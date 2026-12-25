# תרשים Class

המבנה של הנתונים (`S` ב-`app.js`), והמתאמים (Adapter) שמזינים את פונקציות הליבה. השמות הם השמות שבקוד.

```mermaid
classDiagram
  class State {
    +Expense[] expenses
    +Category[] cats
    +Card[] cards
    +Recurring[] recurring
    +number budget
    +Item[] items
    +Income[] incomes
    +Goal[] goals
    +map learned
    +load()
    +save()
    +render()
  }
  class Expense {
    +string id
    +number amount
    +string cat
    +string merchant
    +string date
    +string method
    +string card
    +string src
    +number ts
    +string wid
    +string sig
  }
  class Category {
    +string id
    +string name
    +string icon
    +string color
    +string kw
  }
  class Card {
    +string id
    +string name
    +string last4
    +string issuer
    +string color
  }
  class Recurring {
    +string id
    +string name
    +number amount
    +number day
    +string cat
    +string method
    +string[] done
  }
  class Item {
    +string id
    +string name
    +string store
    +string date
    +number price
    +number warrantyMonths
    +number returnDays
  }

  class PaymentIntake {
    <<core>>
    +addPayment(amount, merchant, card, when, wid) Expense
    +addCharge(charge) Expense
    +manualMatch(charge) Expense
    +parseAmount(text) number
    +autoCat(merchant) string
    +cardFor(last4, issuer) Card
  }
  class WalletAdapter {
    +Native.payments()
  }
  class SmsAdapter {
    +intakeSms(text, from)
    +parseCharge(text, from)
  }
  class ReceiptAdapter {
    +scanReceipt(image)
    +receiptFields(text)
    +Native.receipt()
  }
  class LinkAdapter {
    +intake()
  }
  class RecordPaymentIntent {
    <<Swift>>
    +amount
    +merchant
    +card
    +perform()
  }
  class PaymentQueue {
    <<Swift>>
    +add()
    +all()
    +remove(ids)
    +announce()
  }

  State "1" *-- "*" Expense
  State "1" *-- "*" Category
  State "1" *-- "*" Card
  State "1" *-- "*" Recurring
  State "1" *-- "*" Item
  Expense --> Category : cat
  Expense --> Card : card
  WalletAdapter ..> PaymentIntake : addPayment
  LinkAdapter ..> PaymentIntake : addPayment
  SmsAdapter ..> PaymentIntake : addCharge
  ReceiptAdapter ..> PaymentIntake : autoCat
  PaymentIntake ..> State
  RecordPaymentIntent ..> PaymentQueue
  WalletAdapter ..> PaymentQueue : דרך KupaPlugin
```
