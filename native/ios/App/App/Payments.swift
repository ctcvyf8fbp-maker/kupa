import AppIntents
import Foundation
import PDFKit
import UIKit
import UserNotifications

/// "רישום תשלום": קופה קטנה's action in the Shortcuts app. The Apple Pay automation (Shortcuts, Automation,
/// Wallet) runs it after every payment, with the transaction's amount and business. It records the payment
/// without opening the app: the payment goes into a short list on the phone (PaymentQueue), and a
/// notification says what was recorded. The next time קופה קטנה opens, native.js adds the payments from
/// the list to the expenses, each with the time it was paid. Nothing leaves the phone.
struct RecordPaymentIntent: AppIntent {
    static let title: LocalizedStringResource = "רישום תשלום"
    static let description = IntentDescription(
        "רושם תשלום בקופה קטנה בלי לפתוח את האפליקציה. באוטומציה של הארנק בוחרים בשדות את הסכום ואת בית העסק של העסקה.")
    static let openAppWhenRun = false

    @Parameter(title: "סכום")
    var amount: String

    @Parameter(title: "בית עסק")
    var merchant: String?

    @Parameter(title: "כרטיס")
    var card: String?

    static var parameterSummary: some ParameterSummary {
        Summary("רישום תשלום של \(\.$amount) ב\(\.$merchant)") {
            \.$card
        }
    }

    func perform() async throws -> some IntentResult {
        let payment = PaymentQueue.add(amount: amount, merchant: merchant ?? "", card: card ?? "")
        await PaymentQueue.announce(payment)
        return .result()
    }
}

/// "רישום הודעת חיוב": the same for a charge SMS from the credit card company. A Shortcuts automation on
/// Messages (a message from the card company) runs it with the message's text. The text waits in the same
/// list, and when קופה קטנה opens, native.js reads it with the charge-message reader (intakeSms in charges.js),
/// which also skips codes and ads, and a charge already recorded by the Apple Pay automation.
struct RecordMessageIntent: AppIntent {
    static let title: LocalizedStringResource = "רישום הודעת חיוב"
    static let description = IntentDescription(
        "שומר הודעת SMS על חיוב בכרטיס, והיא נרשמת בקופה קטנה כשפותחים אותה. באוטומציה של ההודעות בוחרים בשדה את תוכן ההודעה.")
    static let openAppWhenRun = false

    @Parameter(title: "הודעה")
    var message: String

    @Parameter(title: "שולח")
    var sender: String?

    static var parameterSummary: some ParameterSummary {
        Summary("רישום הודעת חיוב \(\.$message)") {
            \.$sender
        }
    }

    func perform() async throws -> some IntentResult {
        let text = message.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return .result() }
        let item = PaymentQueue.addMessage(text, from: sender ?? "")
        await PaymentQueue.announceMessage(item)
        return .result()
    }
}

/// "שמירת קבלה": a digital receipt that a shop sends by SMS as a link (PayPlus and similar services send a PDF).
/// A Shortcuts automation on Messages runs it with the message's text. It downloads the receipt from the link,
/// keeps the file and its text in the app's folder, and when קופה קטנה opens, native.js attaches the receipt to
/// the expense with the same amount around the same day (or records a new expense from it).
struct SaveReceiptIntent: AppIntent {
    static let title: LocalizedStringResource = "שמירת קבלה"
    static let description = IntentDescription(
        "מוריד את הקבלה מהקישור שבהודעה ושומר אותה בקופה קטנה, ליד ההוצאה המתאימה. באוטומציה של ההודעות בוחרים בשדה את תוכן ההודעה.")
    static let openAppWhenRun = false

    @Parameter(title: "הודעה")
    var message: String

    static var parameterSummary: some ParameterSummary {
        Summary("שמירת קבלה מ\(\.$message)")
    }

    func perform() async throws -> some IntentResult {
        let text = message.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let link = ReceiptInbox.link(in: text) else {
            await PaymentQueue.notify("בהודעה לא נמצא קישור לקבלה.", id: UUID().uuidString)
            return .result()
        }
        do {
            let item = try await ReceiptInbox.download(link, message: text)
            await PaymentQueue.notify("הקבלה נשמרה. היא תצורף להוצאה כשפותחים את קופה קטנה.",
                                      id: item["id"] as? String ?? UUID().uuidString)
        } catch {
            await PaymentQueue.notify("לא הצלחנו להוריד את הקבלה מהקישור. אפשר לפתוח אותו ולצרף את הקבלה ידנית.",
                                      id: UUID().uuidString)
        }
        return .result()
    }
}

/// The receipt files "שמירת קבלה" downloaded, in the app's own folder until the page has saved them
enum ReceiptInbox {
    enum Failure: Error { case notReceipt }

    static var folder: URL? {
        guard let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else {
            return nil
        }
        let dir = base.appendingPathComponent("kupa-receipts", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    /// the first web link in the message
    static func link(in text: String) -> URL? {
        guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return nil }
        let range = NSRange(text.startIndex..., in: text)
        for match in detector.matches(in: text, options: [], range: range) {
            if let url = match.url, ["http", "https"].contains(url.scheme?.lowercased() ?? "") {
                return url
            }
        }
        return nil
    }

    /// a receipt can only be a PDF or a photo; the type is read from the file's first bytes
    static func kind(_ data: Data) -> (type: String, ext: String)? {
        let head = [UInt8](data.prefix(8))
        if head.starts(with: [0x25, 0x50, 0x44, 0x46]) { return ("application/pdf", "pdf") }
        if head.starts(with: [0xFF, 0xD8, 0xFF]) { return ("image/jpeg", "jpg") }
        if head.starts(with: [0x89, 0x50, 0x4E, 0x47]) { return ("image/png", "png") }
        return nil
    }

    static func download(_ url: URL, message: String) async throws -> [String: Any] {
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("application/pdf,image/*;q=0.9,*/*;q=0.5", forHTTPHeaderField: "Accept")
        let (data, _) = try await URLSession.shared.data(for: request)
        return try store(data, message: message, link: url.absoluteString)
    }

    @discardableResult
    static func store(_ data: Data, message: String, link: String) throws -> [String: Any] {
        guard data.count > 0, data.count < 15_000_000, let kind = kind(data), let dir = folder else {
            throw Failure.notReceipt
        }
        let id = UUID().uuidString
        let name = "\(id).\(kind.ext)"
        try data.write(to: dir.appendingPathComponent(name), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        var text = ""
        var preview = ""
        if kind.ext == "pdf", let doc = PDFDocument(data: data) {
            text = doc.string ?? ""
            // the first page as a picture, for the page to read when the PDF has no text to take
            if let page = doc.page(at: 0) {
                let box = page.bounds(for: .mediaBox)
                let scale = box.width > 0 ? min(4, 1600 / box.width) : 2
                let image = page.thumbnail(of: CGSize(width: box.width * scale, height: box.height * scale), for: .mediaBox)
                if let jpeg = image.jpegData(compressionQuality: 0.85) {
                    preview = "\(id)-page.jpg"
                    try? jpeg.write(to: dir.appendingPathComponent(preview), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                }
            }
        }
        return PaymentQueue.addReceipt(id: id, file: name, type: kind.type, preview: preview,
                                       text: text, message: message, link: link)
    }

    /// a file by its name, only from this folder
    static func data(_ name: String) -> Data? {
        guard !name.isEmpty, !name.contains("/"), !name.contains(".."), let dir = folder else { return nil }
        return try? Data(contentsOf: dir.appendingPathComponent(name))
    }

    static func delete(_ name: String) {
        guard !name.isEmpty, !name.contains("/"), !name.contains(".."), let dir = folder else { return }
        try? FileManager.default.removeItem(at: dir.appendingPathComponent(name))
    }
}

/// The payments "רישום תשלום" recorded that קופה קטנה hasn't taken yet, in a file in the app's own folder.
/// KupaPlugin (SceneDelegate.swift) hands them to the page, and removes them once the page has saved them.
enum PaymentQueue {
    /// posted after a payment is added, so an open page takes it right away
    static let added = Notification.Name("KupaPaymentAdded")
    private static let lock = NSLock()

    private static var file: URL? {
        guard let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else {
            return nil
        }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder.appendingPathComponent("kupa-payments.json")
    }

    private static func read() -> [[String: Any]] {
        guard let file = file, let data = try? Data(contentsOf: file),
              let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else {
            return []
        }
        return list
    }

    // readable while the phone is locked (after it was unlocked once since it was turned on), because
    // paying with the phone or the watch doesn't always unlock it
    private static func write(_ list: [[String: Any]]) {
        guard let file = file, let data = try? JSONSerialization.data(withJSONObject: list) else { return }
        try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// the waiting payments, oldest first
    static func all() -> [[String: Any]] {
        lock.lock()
        defer { lock.unlock() }
        return read()
    }

    @discardableResult
    static func add(amount: String, merchant: String, card: String) -> [String: Any] {
        let payment: [String: Any] = [
            "id": UUID().uuidString,
            "amount": String(amount.prefix(40)),
            "merchant": String(merchant.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80)),
            "card": String(card.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)),
            "ts": (Date().timeIntervalSince1970 * 1000).rounded()
        ]
        lock.lock()
        var list = read()
        list.append(payment)
        if list.count > 500 {
            list.removeFirst(list.count - 500)
        }
        write(list)
        lock.unlock()
        NotificationCenter.default.post(name: added, object: nil)
        return payment
    }

    /// a charge SMS from "רישום הודעת חיוב", kept as text until the page reads it
    @discardableResult
    static func addMessage(_ text: String, from sender: String) -> [String: Any] {
        let item: [String: Any] = [
            "id": UUID().uuidString,
            "sms": String(text.prefix(6000)),
            "from": String(sender.trimmingCharacters(in: .whitespacesAndNewlines).prefix(80)),
            "ts": (Date().timeIntervalSince1970 * 1000).rounded()
        ]
        lock.lock()
        var list = read()
        list.append(item)
        if list.count > 500 {
            list.removeFirst(list.count - 500)
        }
        write(list)
        lock.unlock()
        NotificationCenter.default.post(name: added, object: nil)
        return item
    }

    /// a receipt from "שמירת קבלה": the file stays in ReceiptInbox's folder, the list keeps its name and text
    @discardableResult
    static func addReceipt(id: String, file: String, type: String, preview: String, text: String,
                           message: String, link: String) -> [String: Any] {
        let item: [String: Any] = [
            "id": id,
            "receipt": file,
            "rtype": type,
            "preview": preview,
            "text": String(text.prefix(20000)),
            "msg": String(message.prefix(1000)),
            "link": String(link.prefix(500)),
            "ts": (Date().timeIntervalSince1970 * 1000).rounded()
        ]
        lock.lock()
        var list = read()
        list.append(item)
        write(list)
        lock.unlock()
        NotificationCenter.default.post(name: added, object: nil)
        return item
    }

    static func remove(_ ids: Set<String>) {
        lock.lock()
        defer { lock.unlock() }
        let list = read()
        for item in list where ids.contains(item["id"] as? String ?? "") {
            ReceiptInbox.delete(item["receipt"] as? String ?? "")
            ReceiptInbox.delete(item["preview"] as? String ?? "")
        }
        write(list.filter { !ids.contains($0["id"] as? String ?? "") })
    }

    /// a plain notification, if קופה קטנה may show notifications
    static func notify(_ body: String, id: String) async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else { return }
        let content = UNMutableNotificationContent()
        content.body = body
        content.threadIdentifier = "kupa-payments"
        try? await center.add(UNNotificationRequest(identifier: "kupa-note-" + id, content: content, trigger: nil))
    }

    /// the amount as a number, read the same way as parseAmount in app.js: "12.90", "₪12.90", "12.90 ₪",
    /// "1,234.50", and "12,90" where the comma is the decimal point
    static func number(_ text: String) -> Double {
        var digits = String(text.filter { $0.isASCII && ($0.isNumber || $0 == "." || $0 == ",") })
        if digits.range(of: #",\d{1,2}$"#, options: .regularExpression) != nil,
           digits.range(of: #"\.\d+$"#, options: .regularExpression) == nil {
            digits = digits.replacingOccurrences(of: ".", with: "").replacingOccurrences(of: ",", with: ".")
        } else {
            digits = digits.replacingOccurrences(of: ",", with: "")
        }
        guard let found = digits.range(of: #"^\d*\.?\d+"#, options: .regularExpression),
              let value = Double(digits[found]) else {
            return 0
        }
        return (value * 100).rounded() / 100
    }

    /// a short notification that the message was kept; the page reads the amount when it opens
    static func announceMessage(_ item: [String: Any]) async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else { return }
        let content = UNMutableNotificationContent()
        content.body = "הודעת החיוב נשמרה. היא תירשם כשפותחים את קופה קטנה."
        content.threadIdentifier = "kupa-payments"
        let id = "kupa-sms-" + (item["id"] as? String ?? UUID().uuidString)
        try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
    }

    /// "נרשמו 12.90 ₪ · קפה", if קופה קטנה may show notifications (the reminders' permission)
    static func announce(_ payment: [String: Any]) async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard [.authorized, .provisional, .ephemeral].contains(settings.authorizationStatus) else { return }
        let value = number(payment["amount"] as? String ?? "")
        let merchant = payment["merchant"] as? String ?? ""
        let content = UNMutableNotificationContent()
        if value > 0 {
            let format = NumberFormatter()
            format.locale = Locale(identifier: "he_IL")
            format.numberStyle = .decimal
            format.minimumFractionDigits = value == value.rounded() ? 0 : 2
            format.maximumFractionDigits = 2
            let shown = format.string(from: NSNumber(value: value)) ?? String(value)
            content.body = "נרשמו \(shown) ₪" + (merchant.isEmpty ? "" : " · \(merchant)")
        } else {
            content.body = (merchant.isEmpty ? "נשמר תשלום" : "נשמר תשלום ב\(merchant)")
                + ", אבל הסכום לא נקלט. אפשר להשלים אותו כשפותחים את קופה קטנה."
        }
        content.threadIdentifier = "kupa-payments"
        let id = "kupa-payment-" + (payment["id"] as? String ?? UUID().uuidString)
        try? await center.add(UNNotificationRequest(identifier: id, content: content, trigger: nil))
    }
}
