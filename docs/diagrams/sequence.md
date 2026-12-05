# תרשים Sequence: רישום תשלום באפל פי (US1)

```mermaid
sequenceDiagram
  actor U as משתמשת
  participant W as ארנק + קיצורים
  participant I as רישום תשלום (Swift)
  participant Q as רשימת המתנה
  participant N as התראות iOS
  participant J as native.js
  participant C as addPayment (app.js)
  participant S as localStorage

  U->>W: משלמת באפל פי
  W->>I: perform(סכום, בית עסק)
  I->>Q: add(payment)
  I->>N: "נרשמו 12.90 ₪ · קפה"
  Note over U,N: האפליקציה סגורה
  U->>J: פותחת את קופה קטנה
  J->>Q: payments()
  Q-->>J: [payment]
  loop לכל תשלום
    J->>C: addPayment(amount, merchant, card, ts, wid)
    alt כבר נרשם
      C-->>J: null
    else חדש
      C->>C: קטגוריה + כרטיס
      C-->>J: Expense
    end
  end
  J->>S: save()
  J->>Q: paymentsDone(ids)
  J-->>U: "נרשמו 12.90 ₪", עם אפשרות לשנות
  opt הסכום לא נקלט
    J-->>U: מסך הוספה עם בית העסק
  end
```
