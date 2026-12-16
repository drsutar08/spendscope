import type { TxnType } from './types';

export const CATEGORIES = [
  'Salary',
  'Interest',
  'Refunds & Cashback',
  'Food & Dining',
  'Groceries',
  'Shopping',
  'Transport',
  'Fuel',
  'Travel',
  'Bills & Utilities',
  'Mobile & Internet',
  'Subscriptions & Entertainment',
  'Health',
  'Education',
  'Rent',
  'EMI & Loans',
  'Credit Card Payment',
  'Insurance',
  'Investments',
  'Taxes',
  'Cash Withdrawal',
  'Bank Charges',
  'Transfers',
  'Other',
] as const;

export type Category = (typeof CATEGORIES)[number] | string;

type Rule = { category: Category; pattern: RegExp; only?: TxnType };

/**
 * Ordered keyword rules, tuned for Indian statement narrations.
 * First match wins, so the more specific rules come first.
 */
const RULES: Rule[] = [
  { category: 'Salary', only: 'credit', pattern: /\b(salary|sal\s?cr|sal|payroll|stipend|wages|bonus|incentive|treasury|pension)\b/ },
  { category: 'Interest', only: 'credit', pattern: /\b(int\.?\s?(pd|paid|cr|credit)|interest|sb\s?int|fd\s?int)\b/ },
  { category: 'Refunds & Cashback', only: 'credit', pattern: /\b(refund|reversal|reversed|cashback|cash\s?back|rev\b|chargeback|apbs|dbt|subsidy|ay\s?20\d\d)\b/ },

  { category: 'Education', pattern: /\b(school|college|university|tuition|fees?\s?payment|byju|unacademy|udemy|coursera|vedantu|exam|education|academy)\b/ },
  { category: 'Bank Charges', pattern: /\b(charges?|chrgs?|fee|fees|sms\s?alert|amc|annual\s?maint|min\s?bal|penalty|gst\s?on|debit\s?card\s?(annual|issuance)|chq\s?book|ecs\s?return|bounce|cgst|sgst|igst|processing\s?fee|late\s?(fee|payment)|stamp\s?duty|convenience\s?fee|forex|markup|int\.?\s?coll|dd\s?comm|chg)\b/ },
  { category: 'Taxes', pattern: /\b(gst\s?payment|income\s?tax|tds|advance\s?tax|cbdt|oltas|tin\s?nsdl|challan)\b/ },
  { category: 'Cash Withdrawal', only: 'debit', pattern: /\b(atm|atw|cwdr|to\s?cash|cash\s?wd|cash\s?wdl|cash\s?withdrawal|nwd|eaw|self\s?withdrawal|cash\s?w\/d)\b/ },

  { category: 'EMI & Loans', pattern: /\b(emi|loan|bajaj\s?fin\w*|home\s?loan|personal\s?loan|nach.*(fin|loan)|lendingkart|kreditbee|moneyview|navi\s?fin\w*|auto\s?loan|car\s?loan|vehicle\s?loan|repayment|instal+ment|principal|ln\s?(a\/c|acc|ac)|tvs\s?credit|hdb\s?fin\w*|tata\s?capital|fullerton|muthoot|manappuram|iifl|l&t\s?fin\w*|capital\s?first|finserv|home\s?credit|zestmoney|lazypay|pay\s?later|\bpl\b|(?:ach|nach|ecs)\b.*(?:hd\s?fc|bank\s?limited|financ\w*|housing|capital))\b/ },
  { category: 'Credit Card Payment', only: 'debit', pattern: /\b(credit\s?card|cc\s?payment|card\s?payment|cred\s?club|cred\b|billdesk.*card|bbps.*card|cc\s?bill|ccbill|card\s?bill|cardpay|credit\s?crd|amex|american\s?express|sbi\s?card|(axis|hdfc|icici|kotak)\s?card)\b/ },
  { category: 'Insurance', pattern: /\b(insurance|lic\b|lic\s?of\s?india|hdfc\s?life|icici\s?pru|sbi\s?life|max\s?life|policy\s?bazaar|star\s?health|acko|digit\s?insurance|premium)\b/ },
  { category: 'Investments', pattern: /\b(mutual\s?fund|mf\b|sip\b|zerodha|groww|upstox|kuvera|coin\s?by|nps\b|ppf\b|bse\s?star|cams|kfintech|smallcase|angel\s?one|indmoney|fixed\s?deposit|\bfd\b|rd\s?inst|dividend|redemption|maturity|mf\s?red|demat)\b/ },
  { category: 'Rent', pattern: /\b(rent|nobroker|house\s?rent|landlord|pg\s?rent)\b/ },

  { category: 'Food & Dining', pattern: /\b(swiggy|zomato|eatsure|dominos|domino|pizza|mcdonald|kfc|burger|starbucks|cafe|restaurant|dhaba|biryani|haldiram|chaayos|food|eatclub|box8|faasos)\b/ },
  { category: 'Groceries', pattern: /\b(bigbasket|big\s?basket|blinkit|grofers|zepto|instamart|dmart|d\s?mart|jiomart|more\s?retail|reliance\s?fresh|spencer|nature'?s\s?basket|kirana|grocery|supermarket|milk|dairy|country\s?delight)\b/ },
  { category: 'Fuel', pattern: /\b(petrol|diesel|fuel|hpcl|bpcl|iocl|indian\s?oil|bharat\s?petroleum|hindustan\s?petroleum|shell|nayara|filling\s?station)\b/ },
  { category: 'Transport', pattern: /\b(uber|ola\b|olacabs|rapido|metro|dmrc|bmrcl|fastag|toll|parking|auto\s?rick|bus\s?pass|namma\s?yatri|redbus)\b/ },
  { category: 'Travel', pattern: /\b(irctc|indigo|air\s?india|vistara|akasa|spicejet|makemytrip|mmt\b|goibibo|cleartrip|yatra|ixigo|easemytrip|oyo|airbnb|booking\.com|agoda|hotel|flight|railway)\b/ },
  { category: 'Mobile & Internet', pattern: /\b(jio|airtel|vodafone|\bvi\b|vodafone\s?idea|bsnl|act\s?fibernet|hathway|broadband|recharge|postpaid|prepaid|tata\s?play|dth|d2h|sun\s?direct|mobikwik|freecharge|myjio)\b/ },
  { category: 'Bills & Utilities', pattern: /\b(electricity|bescom|msedcl|tneb|tata\s?power|adani\s?(elec|power)|bses|cesu|tpcodl|wesco|power\s?bill|water\s?bill|gas\s?bill|piped\s?gas|indane|hp\s?gas|bharat\s?gas|mgl|igl|bbps|bill\s?pay|billpay|municipal|property\s?tax|maintenance)\b/ },
  { category: 'Subscriptions & Entertainment', pattern: /\b(netflix|prime\s?video|amazon\s?prime|hotstar|disney|spotify|youtube|google\s?play|apple\.com|itunes|sonyliv|zee5|jiocinema|bookmyshow|pvr|inox|gaana|audible|playstation|steam)\b/ },
  { category: 'Shopping', pattern: /\b(amazon|amzn|flipkart|myntra|ajio|meesho|nykaa|tata\s?cliq|snapdeal|croma|reliance\s?digital|decathlon|ikea|lifestyle|westside|pantaloons|shoppers\s?stop|lenskart|firstcry|purplle|mall|store|mart|retail|pos\s)\b/ },
  { category: 'Health', pattern: /\b(pharma|pharmacy|medical|medicals|chemist|apollo|1mg|netmeds|pharmeasy|hospital|clinic|diagnostic|lab|thyrocare|practo|dr\.|doctor|health|cult\.?fit|gym)\b/ },

  { category: 'Transfers', pattern: /\b(neft|imps|rtgs|upi|transfer|trf|tfr|fund\s?trf|p2p|p2a|self|own\s?account|mob\s?bnk|mmt|ib\s?funds|paytm|phonepe|gpay|google\s?pay|bhim|wallet|cheque|chq|clg|clearing|ft|fund\s?transfer|tpt|ach\s?d|ecs|ib\s?transfer|cash\s?dep|cash\s?deposit|by\s?cash|cdm|dd\s?issue|demand\s?draft)\b/ },
];

export function categorize(description: string, type: TxnType): Category {
  const d = ' ' + description.toLowerCase() + ' ';
  for (const r of RULES) {
    if (r.only && r.only !== type) continue;
    if (r.pattern.test(d)) return r.category;
  }
  // Nothing matched: a card swipe is almost always a purchase.
  if (type === 'debit' && detectMode(description) === 'CARD') return 'Shopping';
  return 'Other';
}

const MODES: [string, RegExp][] = [
  ['UPI', /\bupi\b/i],
  ['NEFT', /\bneft\b/i],
  ['IMPS', /\bimps\b|\bmmt\b/i],
  ['RTGS', /\brtgs\b/i],
  ['ATM', /\b(atm|atw|nwd|eaw|cash\s?wdl)\b/i],
  ['CARD', /\b(pos|card|ecom|visa|mastercard|rupay)\b/i],
  ['NACH', /\b(nach|ach|ecs|si\b|standing\s?instruction|autopay|mandate)\b/i],
  ['CHEQUE', /\b(chq|cheque|clg|clearing)\b/i],
  ['CASH', /\b(cash\s?dep|by\s?cash|cash\s?deposit)\b/i],
  ['NETBANKING', /\b(inb|netbanking|net\s?banking|ib\s|billdesk|payu|razorpay)\b/i],
];

export function detectMode(description: string): string {
  for (const [mode, re] of MODES) if (re.test(description)) return mode;
  return 'OTHER';
}

const STOP = new Set([
  'upi', 'dr', 'cr', 'to', 'by', 'from', 'transfer', 'trf', 'tfr', 'neft', 'imps', 'rtgs', 'mmt', 'p2a', 'p2m',
  'p2p', 'payment', 'paid', 'pay', 'via', 'ref', 'no', 'txn', 'collect', 'request', 'sent', 'received', 'the',
  'pos', 'ecom', 'purchase', 'debit', 'credit', 'card', 'visa', 'rupay', 'mastercard', 'inb', 'ib', 'ach', 'nach',
  'achdr', 'achcr', 'billpay', 'bill', 'bbps', 'online', 'mob', 'mobile', 'banking', 'bank', 'ltd', 'limited',
  'pvt', 'private', 'india', 'ind', 'in', 'and', 'of', 'for', 'na', 'null', 'upiintent', 'upi intent', 'yes', 'ok',
  'okaxis', 'okhdfcbank', 'okicici', 'oksbi', 'ybl', 'paytm', 'apl', 'axl', 'ibl', 'payment from phone',
]);

// 4-letter IFSC bank prefixes that often appear inside UPI narrations.
const BANK_CODE = /^(sbin|hdfc|icic|utib|kkbk|yesb|punb|barb|cnrb|ubin|idib|ioba|indb|idfb|fdrl|kvbl|cbin|bkid|mahb|ucba|aubl|rbl|ratn|pytm|airp|jaka|esfb|uboi|psib|csbk|tmbl|dbss|hsbc|scbl|citi|pmcb|kark|sibl|dlxb|lavb)\w*$/i;

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b(Emi|Atm|Sip|Upi|Lic|Hpcl|Bpcl|Iocl|Irctc|Sbi|Hdfc|Icici|Mf|Nps|Ppf|Gst|Tds)\b/g, (w) => w.toUpperCase());
}

/**
 * Best-effort counterparty name from a narration, e.g.
 *   "UPI/DR/412345678901/SWIGGY/YESB/swiggy@ybl/Payment" -> "Swiggy"
 *   "UPI-RAHUL KUMAR-rahul@okaxis-UTIB0001234-412345-PAY" -> "Rahul Kumar"
 *   "POS 4123XXXX1234 AMAZON PAY INDIA" -> "Amazon Pay"
 */
export function extractMerchant(description: string): string {
  // Narrations a generic splitter cannot name: tax refunds (carry a PAN), branch/ATM cash codes and DBT subsidies.
  if (/\bay\s?20\d\d/i.test(description)) return 'Income Tax Refund';
  if (/\bcwdr\b|^\s*to\s+cash\b/i.test(description)) return 'ATM / Cash';
  if (/\bapbs\b/i.test(description)) return 'Govt Subsidy (APBS)';
  // Standing instructions to a lender: name the lender, not the mandate or the IFSC code.
  const lender = description.match(/^\s*(?:ach|nach|ecs)\b.*?\b(hd\s?fc|icici|axis|kotak|sbi|idfc|bajaj\s?fin\w*|tata\s?capital)\b/i);
  if (lender) {
    const k = lender[1].toLowerCase().replace(/\s+/g, '');
    const names: Record<string, string> = { hdfc: 'HDFC Bank', icici: 'ICICI Bank', axis: 'Axis Bank', kotak: 'Kotak Bank', sbi: 'SBI', idfc: 'IDFC First Bank', tatacapital: 'Tata Capital' };
    return names[k] ?? 'Bajaj Finance';
  }
  // Statements often wrap a bank name mid-word ("HD" / "FC BANK").
  description = description.replace(/\bhd\s+fc\b/gi, 'HDFC');
  const parts = description
    .split(/[\/\-|:*]+|\s{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  for (const raw of parts) {
    let p = raw.replace(/@\S*/g, '').replace(/[^a-zA-Z&.' ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (p.length < 3) continue;
    const words = p.split(' ').filter((w) => {
      const lw = w.toLowerCase().replace(/\.$/, '');
      return lw.length > 1 && !STOP.has(lw) && !BANK_CODE.test(lw) && !/^x+$/i.test(lw);
    });
    if (!words.length) continue;
    p = words.slice(0, 3).join(' ');
    if (p.replace(/[^a-z]/gi, '').length < 3) continue;
    return titleCase(p);
  }
  const fallback = description.replace(/[^a-zA-Z ]/g, ' ').replace(/\s+/g, ' ').trim();
  return fallback ? titleCase(fallback.split(' ').slice(0, 3).join(' ')) : 'Unknown';
}
