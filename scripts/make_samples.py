"""Generate synthetic sample bank statements (CSV, XLSX, PDF) for testing.

Run:  python3 scripts/make_samples.py
Needs: reportlab, openpyxl  (pip install reportlab openpyxl)
All names, accounts and amounts are fictional.
"""
import csv
import random
from datetime import date, timedelta
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "samples"
OUT.mkdir(exist_ok=True)
random.seed(42)

START = date(2024, 4, 1)
END = date(2024, 6, 30)
OPENING = 48250.75


def build_transactions():
    tx = []  # (date, narration, debit, credit)

    def add(d, n, debit=0.0, credit=0.0):
        tx.append((d, n, round(debit, 2), round(credit, 2)))

    d = START
    while d <= END:
        if d.day == 1:
            add(d, f"NEFT CR-HDFC0000123-ACME TECHNOLOGIES PVT LTD-SALARY {d.strftime('%b').upper()} 2024-N{random.randint(10**9, 10**10)}", credit=85000)
        if d.day == 3:
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/RAMESH SHARMA/SBIN/ramesh.landlord@oksbi/House Rent", debit=22000)
        if d.day == 5:
            add(d, f"NACH-DR-ZERODHA BROKING SIP-{random.randint(10**6, 10**7)}", debit=5000)
            add(d, "UPI/DR/{}/NETFLIX/HDFC/netflix@hdfcbank/Monthly autopay".format(random.randint(10**11, 10**12)), debit=649)
        if d.day == 7:
            add(d, f"BBPS/CESU ELECTRICITY BILL/{random.randint(10**8, 10**9)}", debit=random.randint(1400, 2600))
        if d.day == 10:
            add(d, f"EMI HOME LOAN AC 00{random.randint(10**8, 10**9)} INST", debit=18750)
        if d.day == 12:
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/JIO PREPAID/YESB/jio@ybl/Recharge", debit=719)
        if d.day in (2, 9, 16, 23, 30):
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/BIGBASKET/ICIC/bigbasket@icici/Order", debit=random.randint(900, 3200))
        if random.random() < 0.45:
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/SWIGGY/YESB/swiggy.stores@ybl/Food order", debit=random.randint(180, 820))
        if random.random() < 0.25:
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/ZOMATO LTD/HDFC/zomato@hdfcbank/Payment", debit=random.randint(220, 950))
        if random.random() < 0.3:
            add(d, f"UPI/DR/{random.randint(10**11, 10**12)}/UBER INDIA/YESB/uber@ybl/Trip", debit=random.randint(120, 640))
        if random.random() < 0.12:
            add(d, f"POS 4598XXXXXXXX1234 AMAZON PAY INDIA PVT", debit=random.randint(400, 6000))
        if random.random() < 0.06:
            add(d, f"POS 4598XXXXXXXX1234 HPCL FILLING STATION BHUBANESWAR", debit=random.randint(1500, 3000))
        if random.random() < 0.08:
            add(d, f"ATM WDL ATM CASH 1234 BBSR {random.randint(1000, 9999)}", debit=random.choice([2000, 3000, 5000]))
        if random.random() < 0.08:
            add(d, f"UPI/CR/{random.randint(10**11, 10**12)}/PRIYA DAS/UTIB/priya.das@okaxis/Dinner split", credit=random.randint(300, 1500))
        if random.random() < 0.05:
            add(d, f"IMPS/P2A/{random.randint(10**11, 10**12)}/AMIT KUMAR/Rent share", debit=random.randint(2000, 8000))
        if d.day == 28 and d.month == 6:
            add(d, "SB INT PD 01-04-2024 TO 30-06-2024", credit=412.0)
        if d.day == 20 and d.month == 5:
            add(d, "SMS ALERT CHARGES QTR INCL GST", debit=17.7)
            add(d, "REFUND AMAZON PAY INDIA ORDER 402-1234567", credit=1299)
        d += timedelta(days=1)

    rows, bal = [], OPENING
    for (d, n, debit, credit) in tx:
        bal = round(bal - debit + credit, 2)
        rows.append((d, n, debit, credit, bal))
    return rows


ROWS = build_transactions()


def fmt(n):
    """Indian digit grouping, two decimals."""
    s = f"{n:.2f}"
    whole, dec = s.split(".")
    neg = whole.startswith("-")
    whole = whole.lstrip("-")
    if len(whole) > 3:
        head, tail = whole[:-3], whole[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        whole = ",".join(parts) + "," + tail
    return ("-" if neg else "") + whole + "." + dec


def write_csv():
    p = OUT / "hdfc_style_statement.csv"
    with p.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["HDFC BANK Ltd.", "", "", "", "", "", ""])
        w.writerow(["Statement of account: XXXXXXXX4521", "", "", "", "", "", ""])
        w.writerow(["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"])
        for i, (d, n, debit, credit, bal) in enumerate(ROWS):
            ds = d.strftime("%d/%m/%y")
            w.writerow([ds, n, f"{random.randint(10**11, 10**12)}", ds, fmt(debit) if debit else "", fmt(credit) if credit else "", fmt(bal)])
    return p


def write_xlsx():
    from openpyxl import Workbook

    wb = Workbook()
    ws = wb.active
    ws.title = "Statement"
    ws.append(["ICICI Bank - Detailed Statement"])
    ws.append([])
    ws.append(["S No.", "Value Date", "Transaction Date", "Cheque Number", "Transaction Remarks", "Withdrawal Amount (INR )", "Deposit Amount (INR )", "Balance (INR )"])
    for i, (d, n, debit, credit, bal) in enumerate(ROWS, 1):
        ws.append([i, d, d, "-", n, debit or 0, credit or 0, bal])
    for row in ws.iter_rows(min_row=4, min_col=2, max_col=3):
        for c in row:
            c.number_format = "DD/MM/YYYY"
    p = OUT / "icici_style_statement.xlsx"
    wb.save(p)
    return p


def write_pdf_sbi():
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    p = OUT / "sbi_style_statement.pdf"
    c = canvas.Canvas(str(p), pagesize=A4)
    W, H = A4
    cols = {"txn": 30, "val": 88, "desc": 146, "ref": 330, "debit": 445, "credit": 500, "bal": 565}

    def header(page):
        c.setFont("Helvetica-Bold", 13)
        c.drawString(30, H - 40, "State Bank of India")
        c.setFont("Helvetica", 9)
        c.drawString(30, H - 56, "Account Statement  |  Account No: XXXXXXX7788  |  Branch: Bhubaneswar Main")
        c.drawString(30, H - 68, "Statement Period: 01 Apr 2024 to 30 Jun 2024")
        y = H - 95
        c.setFont("Helvetica-Bold", 8)
        c.drawString(cols["txn"], y, "Txn Date")
        c.drawString(cols["val"], y, "Value Date")
        c.drawString(cols["desc"], y, "Description")
        c.drawString(cols["ref"], y, "Ref No./Cheque No.")
        c.drawRightString(cols["debit"], y, "Debit")
        c.drawRightString(cols["credit"], y, "Credit")
        c.drawRightString(cols["bal"], y, "Balance")
        c.setFont("Helvetica", 7.5)
        c.drawCentredString(W / 2, 20, f"Page {page}")
        return y - 16

    page = 1
    y = header(page)
    c.drawString(cols["desc"], y, "Opening Balance")
    c.drawRightString(cols["bal"], y, fmt(OPENING))
    y -= 14
    for (d, n, debit, credit, bal) in ROWS:
        # wrap description at ~38 chars like SBI does
        words, lines, cur = n.split(" "), [], ""
        for wd in words:
            if len(cur) + len(wd) + 1 > 38:
                lines.append(cur)
                cur = wd
            else:
                cur = (cur + " " + wd).strip()
        if cur:
            lines.append(cur)
        # long tokens (UPI strings) wrap by characters
        wrapped = []
        for ln in lines:
            while len(ln) > 40:
                wrapped.append(ln[:40])
                ln = ln[40:]
            wrapped.append(ln)
        need = 11 * len(wrapped) + 4
        if y - need < 40:
            c.showPage()
            page += 1
            y = header(page)
        ds = d.strftime("%-d %b %Y")
        c.setFont("Helvetica", 7.5)
        c.drawString(cols["txn"], y, ds)
        c.drawString(cols["val"], y, ds)
        c.drawString(cols["desc"], y, wrapped[0])
        c.drawString(cols["ref"], y, "TRANSFER" if "UPI" in n else "-")
        if debit:
            c.drawRightString(cols["debit"], y, fmt(debit))
        if credit:
            c.drawRightString(cols["credit"], y, fmt(credit))
        c.drawRightString(cols["bal"], y, fmt(bal))
        for extra in wrapped[1:]:
            y -= 11
            c.drawString(cols["desc"], y, extra)
        y -= 15
    y -= 10
    if y < 60:
        c.showPage(); page += 1; y = header(page)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(cols["desc"], y, "Closing Balance")
    c.drawRightString(cols["bal"], y, fmt(ROWS[-1][4]))
    c.drawString(30, y - 30, "This is a computer generated statement and does not require a signature.")
    c.save()
    return p


def write_pdf_drcr_locked():
    """Single Amount column with Dr/Cr marker, newest-first, password protected."""
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.pdfencrypt import StandardEncryption
    from reportlab.pdfgen import canvas

    p = OUT / "axis_style_locked_statement.pdf"
    enc = StandardEncryption("test1234", canPrint=1)
    c = canvas.Canvas(str(p), pagesize=A4, encrypt=enc)
    W, H = A4

    def header():
        c.setFont("Helvetica-Bold", 12)
        c.drawString(30, H - 40, "Axis Bank Ltd - Statement of Account (password: test1234)")
        c.setFont("Helvetica-Bold", 8)
        y = H - 70
        c.drawString(30, y, "Tran Date")
        c.drawString(90, y, "Particulars")
        c.drawRightString(470, y, "Amount")
        c.drawString(480, y, "Dr/Cr")
        c.drawRightString(570, y, "Balance")
        return y - 15

    y = header()
    for (d, n, debit, credit, bal) in reversed(ROWS[-60:]):
        if y < 40:
            c.showPage(); y = header()
        c.setFont("Helvetica", 7.2)
        c.drawString(30, y, d.strftime("%d-%m-%Y"))
        c.drawString(90, y, n[:62])
        c.drawRightString(470, y, fmt(debit or credit))
        c.drawString(480, y, "DR" if debit else "CR")
        c.drawRightString(570, y, fmt(bal) + " CR")
        y -= 12
    c.save()
    return p


if __name__ == "__main__":
    for fn in (write_csv, write_xlsx, write_pdf_sbi, write_pdf_drcr_locked):
        print("wrote", fn())
    debits = sum(r[2] for r in ROWS)
    credits = sum(r[3] for r in ROWS)
    print(f"rows={len(ROWS)} debits={debits:.2f} credits={credits:.2f} closing={ROWS[-1][4]:.2f}")
    last60 = ROWS[-60:]
    print(f"locked: rows=60 debits={sum(r[2] for r in last60):.2f} credits={sum(r[3] for r in last60):.2f}")
