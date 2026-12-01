# Dummy test data (for this local app only)

Open http://localhost:3000 while the START-APP.bat window is running.

## 1. Ready-made accounts (already verified)

| Role | E-mail | User ID | Password |
|---|---|---|---|
| Student | demo@example.com | AUTH-0001 | Passw0rd123 |
| Teacher | teacher@example.com | AUTH-0002 | Passw0rd123 |
| Admin | admin@example.com | AUTH-0003 | Passw0rd123 |

You can log in with the e-mail or the user ID. To reset everything, stop the server, delete `server/data.json` and start it again.

## 2. Register a new account (shows verification)

| Field | Value |
|---|---|
| Full name | Aline Uwera |
| E-mail | aline@example.com |
| Password and Confirm password | Passw0rd123 |

Press **Register**, then **Demo: open e-mail inbox** to get the code, then **Verify**.

## 3. Authentication homework, step by step

1. Log in as the **student**. On Home press **All students (teacher, admin)**: access is refused (403).
2. Log out, log in as the **teacher**: the same button works. **Manage users** is still refused.
3. Log out, log in as the **admin**: **Manage users** works.
4. **Security > Set up 2FA > Demo: get authenticator code > Enable 2FA**. Save a backup code.
5. Log out and log in again: you are asked for a code. Use **Demo: get authenticator code** or a backup code. If a code is refused right after you used one, wait 30 seconds.
6. **Sessions** lists your logins. **Account** changes the name or password, or deletes the account.

## 4. Stack navigation

Exercises > Stack navigation: shop > Browse products > Power bank > Push: view Wireless earbuds > Pop: go back > Choose this product.

## 5. Forms (Exercises tab)

Press the submit button with empty fields first to see the errors, then type these values. Tap the buttons for choices.

### Form 1: User Registration
Full name `John Doe` · Email `john@example.com` · Password and Confirm `password1` · Phone `0788123456` · switch the terms on.
Error test: name `Jo`, email `wrong`, different confirm password.

### Form 2: Student Admission
Name `Aline Uwera` · Date of birth `2005-03-21` · `Female` · Nationality `Rwandan` · Email `aline@example.com` · Phone `0788123456` · Previous school `Green Hills` · `Software Development` · Score `78`.
Error test: score `45` (below 50) or `101`; date `2005-02-30`.

### Form 3: Banking Transfer (simulation)
Account name `Eric N` · Account number `4001234567` · Amount `5000` · `RWF` · Description `School fees` · PIN `1234`. Then Continue > Confirm transfer.
Error test: account `12ab`, amount `-500`, PIN `12` (the button stays disabled).

### Form 4: Hospital Appointment
Name `Grace M` · Phone `0788123456` · Email empty · `Pediatrics` · `Dr. Ingabire` · Date `2027-01-15` · Time `09:30` · Reason `Regular child check-up`.
Error test: date `2020-01-01`, time `25:00`, reason `pain`.

### Form 5: Job Application
Name `Patrick K` · Email `patrick@example.com` · Phone `0788123456` · `Mobile developer` · `Bachelor` · Experience `2` · Cover letter `I enjoy building React Native apps and would like to join your team this year.` · Select CV: any PDF or Word file.
Error test: experience `-1`, cover letter `Too short`, no CV.

### Form 6: E-Commerce Checkout
Name `Diane I` · Phone `0788123456` · Email `diane@example.com` · Address `KG 11 Ave` · City `Kigali` · Quantity `2` · `Mobile Money` · `Express`.
Error test: quantity `0`.

### Form 7: Event Registration
Name `John Doe` · Email `john@example.com` · Phone `0788123456` · Organization `ABC Ltd` · Job title `Developer` · `Physical` · Days `2` · Dietary empty.
Error test: days `4`.

### Form 8: Property Rental
Name `Sam H` · Phone `0788123456` · Email `sam@example.com` · `Apartment` · Bedrooms `2` · Monthly rent `200000` · Monthly income `600000` · Location `Kicukiro` · Move-in date `2027-02-01` · `Employed`.
Error test: income `500000` (less than 3 × rent), bedrooms `0`, date `2020-05-05`.

## 6. API lab

Exercises > API lab. Search `power` (one result) or `zzz` (no results). Press each card's button. For caching, press **Load with cache** twice, wait 10 seconds and press again.
