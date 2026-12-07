import UIKit
import Capacitor
import LocalAuthentication
import EventKit
import QuickLook

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = KupaViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// The app's one screen: Capacitor's web view with the site's files, plus KupaPlugin.
class KupaViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(KupaPlugin())
        #if DEBUG
        simulatePayments()
        #endif
    }

    #if DEBUG
    /// For the Simulator test in .github/workflows/ios.yml, which can't run a Shortcuts automation:
    ///   -kupaTestPayment "amount|business|card"        a payment already waiting when the page opens
    ///   -kupaTestPaymentLater "amount|business|card"   "רישום תשלום" itself, 15 seconds later, with the page open
    ///   -kupaTestReceipt "line;line;…|message"         a PDF receipt from "שמירת קבלה", waiting when the page opens
    ///   -kupaTestMessage "text"                        a charge SMS from "רישום הודעת חיוב", waiting when the page opens
    private func simulatePayments() {
        let args = ProcessInfo.processInfo.arguments
        func value(_ name: String) -> [String]? {
            guard let i = args.firstIndex(of: name), i + 1 < args.count else { return nil }
            return args[i + 1].components(separatedBy: "|") + ["", ""]
        }
        if let p = value("-kupaTestPayment") {
            PaymentQueue.add(amount: p[0], merchant: p[1], card: p[2])
        }
        if let p = value("-kupaTestReceipt") {
            // a PDF like the receipts PayPlus sends: the shop, the total, and the part paid by card
            let lines = p[0].components(separatedBy: ";")
            let renderer = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 420, height: 60 + lines.count * 28))
            let pdf = renderer.pdfData { context in
                context.beginPage()
                let style = NSMutableParagraphStyle()
                style.alignment = .right
                style.baseWritingDirection = .rightToLeft
                for (i, line) in lines.enumerated() {
                    (line as NSString).draw(in: CGRect(x: 20, y: 30 + i * 28, width: 380, height: 26),
                                            withAttributes: [.font: UIFont.systemFont(ofSize: 16), .paragraphStyle: style])
                }
            }
            try? ReceiptInbox.store(pdf, message: p[1], link: "")
        }
        if let p = value("-kupaTestMessage") {
            PaymentQueue.addMessage(p[0], from: "")
        }
        if let p = value("-kupaTestPaymentLater") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 15) {
                var intent = RecordPaymentIntent()
                intent.amount = p[0]
                intent.merchant = p[1]
                intent.card = p[2]
                let ready = intent
                Task { _ = try? await ready.perform() }
            }
        }
    }
    #endif
}

/// The few things the web page (native.js) asks the phone to do, because a web view can't do them alone:
/// Face ID, the share sheet for saving a file, a preview of a receipt or report, warranty reminders in
/// the calendar, the status bar color, and the payments the Shortcuts action "רישום תשלום" recorded
/// (Payments.swift). Nothing here sends anything off the phone.
@objc(KupaPlugin)
public class KupaPlugin: CAPPlugin, CAPBridgedPlugin, QLPreviewControllerDataSource {
    public let identifier = "KupaPlugin"
    public let jsName = "Kupa"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "bioAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "bioVerify", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "previewFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "addEvents", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "statusBar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "payments", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "paymentsDone", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "receiptFile", returnType: CAPPluginReturnPromise)
    ]
    private var previewURL: URL?

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(paymentAdded), name: PaymentQueue.added, object: nil)
    }

    // a payment came in while the page is open: it takes it (Native.payments)
    @objc private func paymentAdded() {
        DispatchQueue.main.async {
            self.notifyListeners("payment", data: [:])
        }
    }

    // the payments waiting from "רישום תשלום"; they stay until the page says it saved them
    @objc func payments(_ call: CAPPluginCall) {
        call.resolve(["payments": PaymentQueue.all()])
    }

    @objc func paymentsDone(_ call: CAPPluginCall) {
        PaymentQueue.remove(Set(call.getArray("ids", String.self) ?? []))
        call.resolve()
    }

    // a receipt file that "שמירת קבלה" downloaded (ReceiptInbox), as base64, for the page to keep
    @objc func receiptFile(_ call: CAPPluginCall) {
        guard let data = ReceiptInbox.data(call.getString("name") ?? "") else {
            call.reject("missing")
            return
        }
        call.resolve(["data": data.base64EncodedString()])
    }

    // Face ID (or Touch ID): whether the phone has it set up, and asking for it
    @objc func bioAvailable(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        let available = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
        var kind = "none"
        if context.biometryType == .faceID {
            kind = "face"
        } else if context.biometryType == .touchID {
            kind = "touch"
        }
        call.resolve(["available": available, "kind": kind])
    }

    @objc func bioVerify(_ call: CAPPluginCall) {
        let context = LAContext()
        context.localizedCancelTitle = "ביטול"
        context.localizedFallbackTitle = ""
        let reason = call.getString("reason") ?? "פתיחת קופה קטנה"
        context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) { success, _ in
            call.resolve(["ok": success])
        }
    }

    // a file made by the page (backup, CSV, PDF report, receipt), written to the app's temporary folder
    private func writeFile(_ call: CAPPluginCall) -> URL? {
        guard let data = Data(base64Encoded: call.getString("data") ?? "") else { return nil }
        var name = (call.getString("name") ?? "").replacingOccurrences(of: "/", with: "_")
        if name.isEmpty || name.hasPrefix(".") { name = "kupa-file" }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("kupa-files", isDirectory: true)
        do {
            try? FileManager.default.removeItem(at: folder)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appendingPathComponent(name)
            try data.write(to: url, options: .atomic)
            return url
        } catch {
            return nil
        }
    }

    private func topScreen() -> UIViewController? {
        var top = bridge?.viewController
        while let shown = top?.presentedViewController {
            top = shown
        }
        return top
    }

    // the share sheet: "Save to Files", AirDrop, WhatsApp, mail, print
    @objc func shareFile(_ call: CAPPluginCall) {
        guard let url = writeFile(call) else {
            call.reject("The file could not be prepared")
            return
        }
        DispatchQueue.main.async {
            guard let screen = self.topScreen() else {
                call.reject("No screen to show the share sheet on")
                return
            }
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            var answered = false
            sheet.completionWithItemsHandler = { _, completed, _, _ in
                if answered { return }
                answered = true
                call.resolve(["completed": completed])
            }
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = screen.view
                popover.sourceRect = CGRect(x: screen.view.bounds.midX, y: screen.view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            screen.present(sheet, animated: true)
        }
    }

    // a full-screen preview (receipt photo, PDF), with its own share button
    @objc func previewFile(_ call: CAPPluginCall) {
        guard let url = writeFile(call) else {
            call.reject("The file could not be prepared")
            return
        }
        DispatchQueue.main.async {
            guard let screen = self.topScreen() else {
                call.reject("No screen to show the preview on")
                return
            }
            self.previewURL = url
            let preview = QLPreviewController()
            preview.dataSource = self
            screen.present(preview, animated: true)
            call.resolve()
        }
    }

    public func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
        return previewURL == nil ? 0 : 1
    }

    public func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
        return (previewURL ?? FileManager.default.temporaryDirectory) as NSURL
    }

    // warranty reminders as all-day calendar events with an alert at 9:00. On iOS 17 and later the app
    // asks only to add events, so it never sees what else is in the calendar.
    @objc func addEvents(_ call: CAPPluginCall) {
        let items = call.getArray("events", JSObject.self) ?? []
        let store = EKEventStore()
        let save: (Bool) -> Void = { granted in
            guard granted else {
                call.resolve(["added": 0, "denied": true])
                return
            }
            let parse = DateFormatter()
            parse.calendar = Calendar(identifier: .gregorian)
            parse.locale = Locale(identifier: "en_US_POSIX")
            parse.timeZone = TimeZone.current
            parse.dateFormat = "yyyy-MM-dd"
            var added = 0
            for item in items {
                guard let title = item["title"] as? String, let day = item["date"] as? String,
                      let start = parse.date(from: day) else { continue }
                let event = EKEvent(eventStore: store)
                event.calendar = store.defaultCalendarForNewEvents
                event.title = title
                event.notes = item["notes"] as? String
                event.isAllDay = true
                event.startDate = start
                event.endDate = start
                event.addAlarm(EKAlarm(relativeOffset: 9 * 3600))
                do {
                    try store.save(event, span: .thisEvent, commit: false)
                    added += 1
                } catch {
                    continue
                }
            }
            do {
                try store.commit()
            } catch {
                added = 0
            }
            call.resolve(["added": added])
        }
        if #available(iOS 17.0, *) {
            store.requestWriteOnlyAccessToEvents { granted, _ in save(granted) }
        } else {
            store.requestAccess(to: .event) { granted, _ in save(granted) }
        }
    }

    // the clock and battery at the top: dark text on the light theme, light text on the dark one
    @objc func statusBar(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? "auto"
        var style = UIStatusBarStyle.default
        if text == "light" {
            style = .lightContent
        } else if text == "dark" {
            style = .darkContent
        }
        bridge?.statusBarStyle = style
        call.resolve()
    }
}
