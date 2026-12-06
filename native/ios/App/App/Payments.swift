import AppIntents
import Foundation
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

    static func remove(_ ids: Set<String>) {
        lock.lock()
        defer { lock.unlock() }
        write(read().filter { !ids.contains($0["id"] as? String ?? "") })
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
