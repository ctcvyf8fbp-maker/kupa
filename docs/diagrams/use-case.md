# תרשים Use Case (מקור)

```mermaid
flowchart LR
  U(["👤 משתמשת"])
  W(["📱 ארנק + קיצורים"])
  subgraph K["קופה קטנה (MVP)"]
    direction TB
    UC1(("רישום תשלום אפל פי אוטומטי ⭐"))
    UC2(("הוספת הוצאה ידנית"))
    UC3(("צפייה בתקציב ובתחזית"))
    UC4(("בחירת קטגוריה אוטומטית"))
    UC5(("השלמת סכום חסר"))
    UC6(("הגדרת תקציב חודשי"))
  end
  U --> UC1
  W --> UC1
  U --> UC2
  U --> UC3
  UC1 -. include .-> UC4
  UC2 -. include .-> UC4
  UC5 -. extend .-> UC1
  UC6 -. extend .-> UC3
```
