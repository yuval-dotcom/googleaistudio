import type { Language, PropertyType, TransactionType, UserRole } from '../types';

type Dictionary = Record<string, Record<Language, string>>;

const dictionary: Dictionary = {
  // App shell
  app_tagline: { en: 'Real Estate Tracker', he: 'ניהול נכסי נדל"ן' },
  private_portfolio_office: { en: 'Private Portfolio Office', he: 'משרד השקעות משפחתי' },
  secure_property_management: { en: 'Secure Property Management', he: 'ניהול נכסים מאובטח' },
  loading_view: { en: 'Loading view', he: 'טוען מסך' },
  setup_required: { en: 'Setup Required', he: 'נדרשת הגדרה' },
  database_setup_help: {
    en: 'The database schema may be missing. Run npx prisma migrate deploy on the server, then retry.',
    he: 'ייתכן שסכמת הדאטאבייס חסרה. הרץ npx prisma migrate deploy בשרת ואז נסה שוב.',
  },
  retry_connection: { en: 'Retry Connection', he: 'נסה להתחבר שוב' },

  // Navigation
  dashboard: { en: 'Dashboard', he: 'לוח בקרה' },
  home: { en: 'Home', he: 'בית' },
  portfolio: { en: 'Portfolio', he: 'תיק נכסים' },
  assets: { en: 'Assets', he: 'נכסים' },
  tax_report: { en: 'Tax Report', he: 'דוח מס' },
  tax_short: { en: 'Tax', he: 'מס' },
  chat: { en: 'AI Analyst', he: 'אנליסט AI' },
  settings: { en: 'Settings', he: 'הגדרות' },
  quick_add: { en: 'Quick add', he: 'הוספה מהירה' },
  language: { en: 'Language', he: 'שפה' },

  // Login
  login: { en: 'Log In', he: 'התחברות' },
  sign_up: { en: 'Sign Up', he: 'הרשמה' },
  create_new_account: { en: 'Create New Account', he: 'יצירת חשבון חדש' },
  welcome_back: { en: 'Welcome Back', he: 'ברוך שובך' },
  email: { en: 'Email', he: 'אימייל' },
  password: { en: 'Password', he: 'סיסמה' },
  missing_fields: { en: 'Missing Fields', he: 'חסרים פרטים' },
  enter_email_password: { en: 'Please enter both email and password.', he: 'נא להזין אימייל וסיסמה.' },
  use_app_account_or_demo: { en: 'Use app account or Demo', he: 'התחבר עם חשבון או דמו' },
  auth_server_help: {
    en: 'Sign up / Log in with email and password above, or use "Enter as Guest (Demo)" below. Make sure the server is running.',
    he: 'אפשר להירשם או להתחבר עם אימייל וסיסמה, או להיכנס לדמו. ודא שהשרת פעיל.',
  },
  account_created_logging_in: { en: 'Account created! Logging you in...', he: 'החשבון נוצר, מתחבר...' },
  authentication_failed: { en: 'Authentication failed.', he: 'ההתחברות נכשלה.' },
  user_not_found_or_wrong_password: {
    en: 'User not found or wrong password. Sign Up first if you are new.',
    he: 'המשתמש לא נמצא או שהסיסמה שגויה. אם זה משתמש חדש, הירשם קודם.',
  },
  could_not_create_user: { en: 'Could not create user. Try a different email.', he: 'לא ניתן ליצור משתמש. נסה אימייל אחר.' },
  too_many_attempts: { en: 'Too many attempts. Please wait a moment.', he: 'יותר מדי ניסיונות. המתן רגע ונסה שוב.' },
  make_sure_server_running: { en: 'Make sure the server is running.', he: 'ודא שהשרת פעיל.' },
  no_account_demo: { en: 'No account? Enter with sample data', he: 'אין חשבון? היכנס עם נתוני דמו' },
  enter_as_guest_demo: { en: 'Enter as Guest (Demo)', he: 'כניסה כאורח (דמו)' },

  // Stats
  total_equity: { en: 'Total Equity (My Share)', he: 'הון עצמי (החלק שלי)' },
  monthly_cash_flow: { en: 'Monthly Cash Flow', he: 'תזרים מזומנים חודשי' },
  properties: { en: 'Properties', he: 'נכסים' },
  financial_overview: { en: 'Financial Overview', he: 'סקירה פיננסית' },
  recent_activity: { en: 'Recent Activity', he: 'פעילות אחרונה' },
  performance: { en: 'Performance', he: 'ביצועים' },
  portfolio_score: { en: 'Portfolio Score', he: 'ציון תיק נכסים' },
  regions: { en: 'Regions', he: 'אזורים גיאוגרפיים' },
  by_country: { en: 'by Country', he: 'לפי מדינה' },
  net_equity: { en: 'Net equity', he: 'הון נטו' },
  debt: { en: 'Debt', he: 'חוב' },
  filtered_value: { en: 'Filtered Value', he: 'שווי מסונן' },
  owner_filter: { en: 'Owner Filter', he: 'סינון לפי בעלים' },
  all_owners: { en: 'All owners', he: 'כל הבעלים' },
  private_ownership: { en: 'Private ownership', he: 'בעלות פרטית' },
  owner: { en: 'Owner', he: 'בעלים' },
  company: { en: 'Company', he: 'חברה' },
  partner: { en: 'Partner', he: 'שותף' },
  country_currency: { en: 'Country Currency', he: 'מדינות ומטבע השקעה' },
  current_value_local_currency: { en: 'Current value in local currency', he: 'שווי נוכחי במטבע המקומי' },
  current_value_nis_by_country: { en: 'Current Value in NIS by Country', he: 'שווי כיום בשקלים לפי מדינת השקעה' },
  current_value_nis_subtitle: {
    en: 'Converted from each asset currency using current rates',
    he: 'מומר ממטבע כל נכס לפי שערים נוכחיים',
  },
  fx_movement_purchase_rate: { en: 'FX Movement by Purchase Rate', he: 'השפעת שערי מטבע לפי שער רכישה' },
  fx_movement_subtitle: {
    en: 'Difference between purchase FX and current FX on the purchase basis',
    he: 'הפער בין שער הרכישה לשער הנוכחי על בסיס מחיר הקנייה',
  },
  portfolio_value: { en: 'Portfolio Value', he: 'שווי פורטפוליו' },
  portfolio_view: { en: 'Portfolio view', he: 'תצוגת פורטפוליו' },
  my_portfolio: { en: 'My portfolio', he: 'הפורטפוליו שלי' },
  all_partners: { en: 'All partners', he: 'כל השותפים' },
  cash_flow: { en: 'Cash Flow', he: 'תזרים' },
  markets: { en: 'Markets', he: 'שווקים' },
  lease_expiries: { en: 'Lease Expiries', he: 'חוזים שמסתיימים' },
  ends_in_days: { en: 'Ends in', he: 'מסתיים בעוד' },
  days: { en: 'days', he: 'ימים' },
  new_deal_description: {
    en: 'Analyze a new investment opportunity and see NOI, Cap Rate and Cash-on-Cash.',
    he: 'בדוק הזדמנות השקעה חדשה וקבל NOI, Cap Rate ו־Cash-on-Cash.',
  },
  analyze: { en: 'Analyze', he: 'נתח' },
  all: { en: 'All', he: 'הכול' },
  asset_singular: { en: 'asset', he: 'נכס' },
  asset_plural: { en: 'assets', he: 'נכסים' },
  income_short: { en: 'Inc', he: 'הכ' },
  expense_short: { en: 'Exp', he: 'הוצ' },
  local_value: { en: 'Local value', he: 'שווי במטבע מקומי' },
  purchase_base: { en: 'Purchase base', he: 'בסיס קנייה' },
  purchase_rate: { en: 'Purchase rate', he: 'שער רכישה' },
  current_rate: { en: 'Current rate', he: 'שער נוכחי' },

  // AI & Insights
  ai_analyst: { en: 'AI Analyst', he: 'אנליסט בינה מלאכותית' },
  analyze_with_ai: { en: 'Analyze Portfolio with AI', he: 'נתח את התיק עם AI' },
  analyzing: { en: 'Analyzing performance...', he: 'מנתח נתונים...' },
  ai_warning: {
    en: 'InvestorPro AI may occasionally provide inaccurate estimates.',
    he: 'אנליסט ה-AI עשוי לספק הערכות לא מדויקות לעיתים.',
  },
  ai_consent_title: { en: 'AI analysis', he: 'ניתוח AI' },
  ai_consent_body: {
    en: 'Portfolio data will be sent to our server for AI analysis. It is not used for AI training. Do you want to continue?',
    he: 'נתוני התיק יישלחו לשרת שלנו לניתוח AI. הנתונים לא משמשים לאימון מודלים. להמשיך?',
  },
  i_understand: { en: 'I understand', he: 'אני מבין/ה' },
  ai_error: { en: 'Error analyzing data.', he: 'שגיאה בניתוח הנתונים.' },
  ask_about_portfolio: { en: 'Ask about your ROI, maintenance...', he: 'שאל על תשואה, תחזוקה...' },
  ai_limit_reached: { en: 'AI limit reached for now.', he: 'מכסת ה-AI נוצלה כרגע.' },
  active_analyst: { en: 'Active Analyst', he: 'אנליסט פעיל' },
  ai_is_thinking: { en: 'AI is thinking...', he: 'ה־AI חושב...' },

  // Property Actions
  view_all: { en: 'View All', he: 'הצג הכל' },
  add_property: { en: 'Add Property', he: 'הוסף נכס' },
  edit_property: { en: 'Edit Property', he: 'ערוך נכס' },
  delete_property: { en: 'Delete Property', he: 'מחק נכס' },
  filter_all: { en: 'All Types', he: 'כל הסוגים' },
  active_assets: { en: 'Active Assets', he: 'נכסים פעילים' },
  show_map: { en: 'Show Map', he: 'הצג מפה' },
  hide_map: { en: 'Hide Map', he: 'הסתר מפה' },
  no_properties: { en: 'No properties yet.', he: 'עדיין אין נכסים.' },
  asset_register: { en: 'Asset Register', he: 'רשם נכסים' },
  assets_map: { en: 'Assets Map', he: 'מפת נכסים' },
  geocoding_asset_addresses: { en: 'Geocoding asset addresses...', he: 'מאתר כתובות נכסים...' },
  assets_placed_on_map: { en: 'assets placed on map', he: 'נכסים מוצגים במפה' },
  addresses_not_found: { en: 'addresses not found', he: 'כתובות לא נמצאו' },
  open_asset: { en: 'Open asset', he: 'פתח נכס' },
  loading_map: { en: 'Loading map', he: 'טוען מפה' },
  units: { en: 'Units', he: 'יחידות' },
  unit: { en: 'Unit', he: 'יחידה' },
  single_asset: { en: 'Single', he: 'נכס יחיד' },

  // Property Fields
  general_info: { en: 'General Info', he: 'פרטים כלליים' },
  address: { en: 'Address', he: 'כתובת' },
  country: { en: 'Country', he: 'מדינה' },
  type: { en: 'Type', he: 'סוג נכס' },
  me: { en: 'Me', he: 'אני' },
  my_share: { en: 'My Share', he: 'החלק שלי' },
  my_effective_share: { en: 'My Effective Share', he: 'החלק האפקטיבי שלי' },
  via: { en: 'Via', he: 'דרך' },
  total_value: { en: 'Total Value', he: 'שווי שוק כולל' },
  roi: { en: 'ROI', he: 'תשואה' },
  estimated_cap_rate: { en: 'Estimated ROI (Cap Rate)', he: 'תשואה משוערת (Cap Rate)' },
  holding_company: { en: 'Holding Company', he: 'חברת אחזקות / חברה בעלים' },
  personal_ownership_none: { en: 'Personal Ownership (None)', he: 'בעלות פרטית (ללא חברה)' },
  enter_holding_company_name: { en: 'Enter Holding Company Name', he: 'הזן שם חברת אחזקות' },
  ownership_pct: { en: 'Ownership %', he: 'אחוז בעלות' },
  add_partner: { en: 'Add Partner', he: 'הוסף שותף' },
  partner_name: { en: 'Partner Name', he: 'שם שותף' },
  local_currency: { en: 'Local Currency', he: 'מטבע מקומי' },
  purchase_price: { en: 'Purchase Price', he: 'מחיר קנייה' },
  current_value: { en: 'Current Value', he: 'שווי נוכחי' },
  use_purchase_price_if_empty: { en: 'If empty, purchase price is used as the asset value.', he: 'אם ריק, מחיר הקנייה ישמש כשווי הנכס.' },
  purchase_fx_rate: { en: 'Purchase FX Rate', he: 'שער רכישה' },
  nis_per_currency: { en: 'NIS per', he: 'ש"ח לכל' },
  purchase_price_nis_at_purchase: { en: 'Purchase Price in NIS at Purchase Date', he: 'מחיר קנייה בשקלים ביום הרכישה' },
  calculated_purchase_price_nis: { en: 'Calculated purchase price in NIS', he: 'מחיר קנייה מחושב בשקלים' },
  calculated_from_price_fx: {
    en: 'Calculated from purchase price and FX rate',
    he: 'יחושב אוטומטית לפי מחיר ושער רכישה',
  },
  calculated_automatically_purchase_fx: {
    en: 'Calculated automatically: local price x purchase FX rate.',
    he: 'מחושב אוטומטית: מחיר במטבע מקומי כפול שער רכישה.',
  },
  fx_impact_today: { en: 'FX impact today vs purchase NIS basis:', he: 'השפעת שער מט"ח לפי השערים של היום:' },
  purchase_rate_vs_current: { en: 'Purchase rate vs current rate:', he: 'שער רכישה מול שער נוכחי:' },
  purchase_fx_rate_required: {
    en: 'Purchase FX rate is required to calculate the NIS purchase basis.',
    he: 'חובה להזין שער רכישה כדי לחשב את מחיר הקנייה בשקלים.',
  },
  address_required: { en: 'Address is required.', he: 'חובה להזין כתובת.' },
  ownership_total_exceeds: { en: 'Total ownership cannot exceed 100%', he: 'סך הבעלות לא יכול לעבור 100%' },
  currently: { en: 'Currently', he: 'כרגע' },
  failed_to_save: { en: 'Failed to save.', he: 'השמירה נכשלה.' },
  confirm_delete_property: {
    en: 'Delete this property permanently? Related data may also be removed.',
    he: 'למחוק את הנכס לצמיתות? ייתכן שגם נתונים קשורים יימחקו.',
  },
  failed_to_delete_property: { en: 'Failed to delete property.', he: 'מחיקת הנכס נכשלה.' },

  // Property Tabs
  overview: { en: 'Overview', he: 'סקירה' },
  financials: { en: 'Financials', he: 'פיננסים' },
  partners: { en: 'Partners', he: 'שותפים' },
  docs: { en: 'Docs', he: 'מסמכים' },
  transactions: { en: 'History', he: 'היסטוריה' },

  // Lease & Units
  lease_info: { en: 'Lease Info', he: 'פרטי חוזה' },
  units_tenants: { en: 'Sub-Units & Tenants', he: 'יחידות משנה ושוכרים' },
  tenant: { en: 'Tenant', he: 'שם השוכר' },
  lease_expires: { en: 'Lease Expires', he: 'סיום חוזה' },
  expires: { en: 'Expires', he: 'מסתיים' },
  monthly: { en: 'Monthly', he: 'חודשי' },
  no_lease_active: { en: 'No lease active', he: 'אין חוזה שכירות פעיל' },
  monthly_rent: { en: 'Monthly Rent', he: 'דמי שכירות' },
  total_rent: { en: 'Total Rent', he: 'סה"כ שכירות' },
  vacant: { en: 'Vacant', he: 'פנוי' },
  rent: { en: 'Rent', he: 'שכירות' },
  add_unit: { en: 'Add unit', he: 'הוסף יחידה' },
  add_new_unit: { en: 'Add New Unit', he: 'הוסף יחידה חדשה' },
  multi_unit: { en: 'Multi-Unit?', he: 'כמה יחידות?' },
  unit_name: { en: 'Unit name', he: 'שם יחידה' },
  size_sqm: { en: 'Size sqm', he: 'שטח במ"ר' },

  // Financial details
  monthly_mortgage: { en: 'Monthly Mortgage', he: 'משכנתא חודשית' },
  loan_balance: { en: 'Loan Balance', he: 'יתרת הלוואה' },
  bank_name: { en: 'Bank Name', he: 'שם הבנק' },
  mortgage_mix: { en: 'Mortgage Mix', he: 'תמהיל משכנתא' },
  fixed: { en: 'Fixed', he: 'קבועה' },
  variable: { en: 'Variable', he: 'משתנה' },
  prime: { en: 'Prime', he: 'פריים' },
  interest_payment: { en: 'Interest payment', he: 'תשלום ריבית' },
  principal_payment: { en: 'Principal payment', he: 'תשלום קרן' },
  original_amount: { en: 'Original amount', he: 'סכום מקורי' },
  current_balance: { en: 'Current balance', he: 'יתרה נוכחית' },
  monthly_payment: { en: 'Monthly payment', he: 'תשלום חודשי' },
  add_loan: { en: 'Add Loan', he: 'הוסף הלוואה' },
  new_loan: { en: 'New Loan', he: 'הלוואה חדשה' },
  ownership_structure: { en: 'Ownership Structure', he: 'מבנה בעלות' },
  me_sole_owner: { en: 'Me (Sole Owner)', he: 'אני (בעלות מלאה)' },
  documents: { en: 'Documents', he: 'מסמכים' },
  no_documents_yet: { en: 'No documents yet', he: 'עדיין אין מסמכים' },
  private_documents_note: {
    en: 'Your documents are stored in a private secure bucket. View links expire after 1 hour for your safety.',
    he: 'המסמכים נשמרים ב־bucket פרטי ומאובטח. קישורי צפייה פגים אחרי שעה להגנה עליך.',
  },
  property_ledger: { en: 'Property Ledger', he: 'יומן נכס' },
  items: { en: 'items', he: 'פריטים' },
  no_transactions_recorded: { en: 'No transactions recorded', he: 'לא נרשמו תנועות' },
  new_unit: { en: 'New Unit', he: 'יחידה חדשה' },
  new_partner: { en: 'New Partner', he: 'שותף חדש' },
  description: { en: 'Description', he: 'תיאור' },
  entity_name: { en: 'Entity name', he: 'שם ישות / שותף' },
  percentage_0_100: { en: 'Percentage (0-100)', he: 'אחוז (0-100)' },
  property: { en: 'Property', he: 'נכס' },
  amount: { en: 'Amount', he: 'סכום' },
  category: { en: 'Category', he: 'קטגוריה' },
  new_transaction: { en: 'New Transaction', he: 'תנועה חדשה' },
  reason_notes: { en: 'Reason / Notes', he: 'סיבה / פירוט חופשי' },
  reason_notes_placeholder: {
    en: 'Example: AC repair, June rent, partner reimbursement...',
    he: 'לדוגמה: תיקון מזגן, שכירות חודש יוני, החזר לשותף...',
  },
  save_transaction: { en: 'Save Transaction', he: 'שמור תנועה' },
  saving: { en: 'Saving...', he: 'שומר...' },
  failed_to_save_transaction: { en: 'Failed to save transaction.', he: 'שמירת התנועה נכשלה.' },

  // Tax Report
  tax_liability: { en: 'Global Tax Liability', he: 'חבות מס גלובלית' },
  estimated: { en: 'Estimated', he: 'משוער' },
  income_by_country: { en: 'Income by Country', he: 'הכנסה לפי מדינה' },
  export_excel: { en: 'Export CSV', he: 'ייצוא CSV' },
  accountant_view: { en: 'Accountant View', he: 'תצוגת רואה חשבון' },
  tax_short_label: { en: 'TAX', he: 'מס' },

  // Deal analysis
  deal_analysis: { en: 'Deal Analysis', he: 'בדיקת נכס חדש' },
  deal_analysis_subtitle: {
    en: 'Investment report, scenarios and market research',
    he: 'דוח השקעה, תרחישים ומחקר שוק',
  },
  deal_analysis_backend_only: {
    en: 'Deal analysis is only available with the Node API backend.',
    he: 'בדיקת נכס חדש זמינה רק עם שרת Node API.',
  },
  new_deal: { en: 'New Deal', he: 'עסקה חדשה' },
  full_model: { en: 'Full model', he: 'מודל מלא' },
  asset_name: { en: 'Asset name', he: 'שם הנכס' },
  city: { en: 'City', he: 'עיר' },
  full_address_approval_hint: {
    en: 'Address (used only with full-address approval)',
    he: 'כתובת (תישלח רק באישור כתובת מלאה)',
  },
  purchase: { en: 'Purchase', he: 'קנייה' },
  equity: { en: 'Equity', he: 'הון עצמי' },
  loan: { en: 'Loan', he: 'הלוואה' },
  interest_pct: { en: 'Interest %', he: 'ריבית %' },
  hold_years: { en: 'Hold years', he: 'שנות החזקה' },
  amortization_years: { en: 'Amortization years', he: 'שנות פריסה' },
  annual_debt_service: { en: 'Annual debt service', he: 'שירות חוב שנתי' },
  annual_rent: { en: 'Annual rent', he: 'שכירות שנתית' },
  operating_expenses: { en: 'Operating expenses', he: 'הוצאות תפעול' },
  occupancy_0_1: { en: 'Occupancy 0-1', he: 'תפוסה 0-1' },
  acquisition_costs: { en: 'Acquisition costs', he: 'עלויות רכישה' },
  sale_costs: { en: 'Sale costs', he: 'עלויות מכירה' },
  annual_capex_reserve: { en: 'Annual CAPEX reserve', he: 'רזרבת שיפוץ שנתית' },
  rent_growth_pct: { en: 'Rent growth %', he: 'צמיחת שכירות %' },
  expense_growth_pct: { en: 'Expense growth %', he: 'צמיחת הוצאות %' },
  exit_cap_pct: { en: 'Exit cap %', he: 'שיעור היוון ביציאה %' },
  terminal_value: { en: 'Terminal value', he: 'שווי יציאה' },
  income_tax_pct: { en: 'Income tax %', he: 'מס הכנסה %' },
  purchase_fx: { en: 'Purchase FX', he: 'שער רכישה' },
  current_fx: { en: 'Current FX', he: 'שער נוכחי' },
  analyze_deal: { en: 'Analyze Deal', he: 'נתח עסקה' },
  recent_analyses: { en: 'Recent Analyses', he: 'בדיקות אחרונות' },
  no_analyzed_deals: { en: 'No analyzed deals yet.', he: 'עדיין אין עסקאות שנבדקו.' },
  create_deal_report: { en: 'Create Deal Report', he: 'יצירת דוח עסקה' },
  anonymous: { en: 'Anonymous', he: 'אנונימי' },
  full_address: { en: 'Full address', he: 'כתובת מלאה' },
  include_ai_market_research: { en: 'Include AI market research', he: 'כלול מחקר שוק AI' },
  create: { en: 'Create', he: 'צור' },
  full_report: { en: 'Full Report', he: 'דוח מלא' },
  investment_report: { en: 'Investment Report', he: 'דוח השקעה' },
  after_tax_cashflow: { en: 'After-tax cashflow', he: 'תזרים אחרי מס' },
  fx_change: { en: 'FX change', he: 'שינוי מט"ח' },
  risks: { en: 'Risks', he: 'סיכונים' },
  scenarios: { en: 'Scenarios', he: 'תרחישים' },
  portfolio_comparison: { en: 'Portfolio comparison', he: 'השוואה לפורטפוליו' },
  matching_assets: { en: 'matching assets', he: 'נכסים תואמים' },
  cap_delta: { en: 'Cap delta', he: 'פער Cap' },
  coc_delta: { en: 'CoC delta', he: 'פער CoC' },
  market_research: { en: 'Market research', he: 'מחקר שוק' },
  failed_to_load_deals: { en: 'Failed to load deals', he: 'טעינת העסקאות נכשלה' },
  failed_to_analyze_deal: { en: 'Failed to analyze deal', he: 'ניתוח העסקה נכשל' },
  failed_to_create_deal_report: { en: 'Failed to create deal report', he: 'יצירת דוח העסקה נכשלה' },

  // Settings/Admin
  company_management: { en: 'Company Management', he: 'ניהול חברות' },
  no_companies_added: { en: 'No companies added', he: 'לא נוספו חברות' },
  company_name: { en: 'Company Name', he: 'שם חברה' },
  your_share_pct: { en: 'Your % Share', he: 'האחוז שלך' },
  my_ownership: { en: 'My Ownership', he: 'הבעלות שלי' },
  add_company: { en: 'Add company', he: 'הוסף חברה' },
  server_api: { en: 'Server & API', he: 'שרת ו־API' },
  server_data_summary: {
    en: 'Your data is stored on the server. Assets in your account:',
    he: 'הנתונים שלך נשמרים בשרת. נכסים בחשבון:',
  },
  api_endpoints_json: { en: 'API endpoints (JSON)', he: 'נקודות API (JSON)' },
  users_list_dev: { en: 'Users list (dev)', he: 'רשימת משתמשים (פיתוח)' },
  admin_users: { en: 'Admin Users', he: 'ניהול משתמשים' },
  refresh_users: { en: 'Refresh users', he: 'רענן משתמשים' },
  no_users_found: { en: 'No users found', he: 'לא נמצאו משתמשים' },
  you: { en: 'You', he: 'אתה' },
  role_for: { en: 'Role for', he: 'תפקיד עבור' },
  delete_user: { en: 'Delete user', he: 'מחק משתמש' },
  new_password: { en: 'New password', he: 'סיסמה חדשה' },
  reset: { en: 'Reset', he: 'איפוס' },
  active_user: { en: 'Active', he: 'פעיל' },
  frozen_user: { en: 'Frozen', he: 'מוקפא' },
  freeze_user: { en: 'Freeze user', he: 'הקפא משתמש' },
  restore_user: { en: 'Restore user', he: 'החזר משתמש' },
  account: { en: 'Account', he: 'חשבון' },
  save_all_changes: { en: 'Save All Changes', he: 'שמור את כל השינויים' },
  currency_api_key: { en: 'Currency API Key', he: 'מפתח API לשערי מטבע' },
  password_min_6: { en: 'Password must be at least 6 characters', he: 'סיסמה חייבת להכיל לפחות 6 תווים' },
  failed_to_load_users: { en: 'Failed to load users', he: 'טעינת המשתמשים נכשלה' },
  failed_to_reset_password: { en: 'Failed to reset password', he: 'איפוס הסיסמה נכשל' },
  failed_to_update_role: { en: 'Failed to update role', he: 'עדכון התפקיד נכשל' },
  failed_to_update_status: { en: 'Failed to update user status', he: 'עדכון סטטוס המשתמש נכשל' },
  failed_to_delete_user: { en: 'Failed to delete user', he: 'מחיקת המשתמש נכשלה' },
  confirm_delete_user: { en: 'Delete', he: 'למחוק את' },
  user_summary: { en: 'User Summary', he: 'סיכום משתמש' },
  asset_count: { en: 'Assets', he: 'נכסים' },
  document_count: { en: 'Documents', he: 'מסמכים' },
  last_activity: { en: 'Last activity', he: 'פעילות אחרונה' },
  recent_errors: { en: 'Recent errors', he: 'שגיאות אחרונות' },
  no_recent_errors: { en: 'No recent errors', he: 'אין שגיאות אחרונות' },
  no_activity_yet: { en: 'No activity yet', he: 'אין פעילות עדיין' },
  admin_logs: { en: 'Admin Logs', he: 'לוגים לאדמין' },
  logs_privacy_note: {
    en: 'Technical activity only. Asset amounts, document contents, passwords and signed links are not shown.',
    he: 'פעילות טכנית בלבד. סכומים, תוכן מסמכים, סיסמאות וקישורים חתומים לא מוצגים.',
  },
  all_logs: { en: 'All logs', he: 'כל הלוגים' },
  activity_logs: { en: 'User activity', he: 'פעילות משתמשים' },
  system_errors: { en: 'System errors', he: 'שגיאות מערכת' },
  all_users: { en: 'All users', he: 'כל המשתמשים' },
  refresh_logs: { en: 'Refresh logs', he: 'רענן לוגים' },
  failed_to_load_admin_data: { en: 'Failed to load admin data', he: 'טעינת נתוני האדמין נכשלה' },
  failed_to_load_logs: { en: 'Failed to load logs', he: 'טעינת הלוגים נכשלה' },
  no_logs_found: { en: 'No logs found', he: 'לא נמצאו לוגים' },
  log_type: { en: 'Log type', he: 'סוג לוג' },
  user_filter: { en: 'User filter', he: 'סינון משתמש' },
  audit_log: { en: 'Activity', he: 'פעילות' },
  system_log: { en: 'System', he: 'מערכת' },
  action: { en: 'Action', he: 'פעולה' },
  status: { en: 'Status', he: 'סטטוס' },
  source: { en: 'Source', he: 'מקור' },
  route: { en: 'Route', he: 'נתיב' },
  unknown_user: { en: 'Unknown user', he: 'משתמש לא ידוע' },

  // Common
  save: { en: 'Save', he: 'שמור' },
  cancel: { en: 'Cancel', he: 'ביטול' },
  upload: { en: 'Upload', he: 'העלאה' },
  delete: { en: 'Delete', he: 'מחיקה' },
  loading: { en: 'Loading...', he: 'טוען...' },
  logout: { en: 'Log Out', he: 'התנתק' },
  reset_defaults: { en: 'Reset to Defaults', he: 'אפס להגדרות יצרן' },
  exchange_rates: { en: 'Exchange Rates', he: 'שערי חליפין' },
  base_nis: { en: 'Base: NIS', he: 'בסיס: שקל' },
  failed: { en: 'Failed', he: 'נכשל' },
};

export const t = (key: string, lang: Language): string => {
  return dictionary[key]?.[lang] ?? dictionary[key]?.en ?? key;
};

export const hasTranslation = (key: string): boolean => Boolean(dictionary[key]);

export const getDir = (lang: Language): 'ltr' | 'rtl' => {
  return lang === 'he' ? 'rtl' : 'ltr';
};

export const isRtl = (lang: Language): boolean => lang === 'he';

export const translatePropertyType = (value: string | PropertyType | null | undefined, lang: Language): string => {
  const normalized = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  const keyByType: Record<string, Record<Language, string>> = {
    residential: { en: 'Residential', he: 'מגורים' },
    commercial: { en: 'Commercial', he: 'מסחרי' },
    shop: { en: 'Shop', he: 'חנות' },
    logistics: { en: 'Logistics', he: 'לוגיסטיקה' },
    land: { en: 'Land', he: 'קרקע' },
    foreign: { en: 'Foreign', he: 'חו"ל' },
    'pension fund': { en: 'Pension Fund', he: 'נכס פיננסי' },
    pensionfund: { en: 'Pension / Fund', he: 'פנסיה / קרן' },
    pension_fund: { en: 'Pension Fund', he: 'נכס פיננסי' },
  };
  return keyByType[normalized]?.[lang] ?? String(value || '');
};

export const translateCountry = (value: string | null | undefined, lang: Language): string => {
  const normalized = String(value || '').trim().toUpperCase();
  const countryByCode: Record<string, Record<Language, string>> = {
    IL: { en: 'Israel', he: 'ישראל' },
    ISRAEL: { en: 'Israel', he: 'ישראל' },
    ישראל: { en: 'Israel', he: 'ישראל' },
    US: { en: 'United States', he: 'ארצות הברית' },
    USA: { en: 'United States', he: 'ארצות הברית' },
    'UNITED STATES': { en: 'United States', he: 'ארצות הברית' },
    DE: { en: 'Germany', he: 'גרמניה' },
    GERMANY: { en: 'Germany', he: 'גרמניה' },
  };
  return countryByCode[normalized]?.[lang] ?? String(value || '');
};

export const translateRole = (role: UserRole | string | null | undefined, lang: Language): string => {
  if (role === 'ADMIN') return lang === 'he' ? 'מנהל' : 'Admin';
  if (role === 'PARTNER') return lang === 'he' ? 'שותף' : 'Partner';
  return String(role || '');
};

export const translateTransactionType = (type: TransactionType | string | null | undefined, lang: Language): string => {
  if (String(type).toLowerCase() === 'income') return lang === 'he' ? 'הכנסה' : 'Income';
  if (String(type).toLowerCase() === 'expense') return lang === 'he' ? 'הוצאה' : 'Expense';
  return String(type || '');
};

export const translateCategory = (category: string | null | undefined, lang: Language): string => {
  if (lang !== 'he') return String(category || '');
  const normalized = String(category || '').trim().toLowerCase();
  const categories: Record<string, string> = {
    rent: 'שכירות',
    deposit: 'פיקדון',
    other: 'אחר',
    maintenance: 'תחזוקה',
    mortgage: 'משכנתא',
    tax: 'מס',
    utilities: 'חשבונות',
    insurance: 'ביטוח',
    repairs: 'תיקונים',
  };
  return categories[normalized] ?? String(category || '');
};

export const translateDealDecision = (decision: string | null | undefined, lang: Language): string => {
  if (decision === 'BUY') return lang === 'he' ? 'כדאי לבדוק רכישה' : 'BUY';
  if (decision === 'AVOID') return lang === 'he' ? 'להימנע' : 'AVOID';
  return lang === 'he' ? 'דורש בדיקה' : 'CHECK';
};

export const translateMarketResearchStatus = (status: string | null | undefined, lang: Language): string => {
  if (status === 'verified') return lang === 'he' ? 'מאומת עם מקורות' : 'verified';
  if (status === 'unverified') return lang === 'he' ? 'לא מאומת' : 'unverified';
  if (status === 'unavailable') return lang === 'he' ? 'לא זמין' : 'unavailable';
  if (status === 'skipped') return lang === 'he' ? 'דולג' : 'skipped';
  return String(status || '');
};

export const translateScenarioName = (name: string, lang: Language): string => {
  if (name === 'downside') return lang === 'he' ? 'תרחיש שמרני' : 'Downside';
  if (name === 'upside') return lang === 'he' ? 'תרחיש אופטימי' : 'Upside';
  return lang === 'he' ? 'תרחיש בסיס' : 'Base';
};

export const translateDealWarning = (warning: string, lang: Language): string => {
  if (lang !== 'he') return warning;
  if (warning.includes('Purchase price must be greater than zero')) return 'מחיר הקנייה חייב להיות גדול מאפס.';
  if (warning.includes('Equity must be greater than zero')) return 'ההון העצמי חייב להיות גדול מאפס.';
  if (warning.includes('High leverage')) return 'מינוף גבוה: יחס החוב לשווי מעל 75%.';
  if (warning.includes('Debt coverage is thin')) return 'כיסוי החוב חלש: DSCR נמוך מ־1.20.';
  if (warning.includes('cash flow after debt is negative')) return 'התזרים השנתי לאחר חוב צפוי להיות שלילי.';
  if (warning.includes('Cap rate is low')) return 'שיעור התשואה נמוך ביחס למחיר הנכס.';
  if (warning.includes('Current FX rate')) return 'שער המט"ח הנוכחי נמוך משמעותית משער הרכישה.';
  return warning;
};

export const translatePortfolioNote = (note: string, lang: Language): string => {
  if (lang !== 'he') return note;
  if (note.includes('No matching portfolio assets')) return 'לא נמצאו נכסים דומים בפורטפוליו לפי מדינה וסוג נכס.';
  const compared = note.match(/Compared against (\d+) matching portfolio asset/);
  if (compared) return `ההשוואה בוצעה מול ${compared[1]} נכסים דומים בפורטפוליו.`;
  if (note.includes('Deal cap rate is below')) return 'שיעור התשואה של העסקה נמוך מהממוצע בנכסים דומים.';
  if (note.includes('Deal cash-on-cash is below')) return 'תשואת המזומן של העסקה נמוכה מהממוצע בנכסים דומים.';
  return note;
};
