import type { Lang, VehicleType, DeliveryStatus } from "./types";

export const LANG_LABELS: Record<Lang, string> = {
  mr: "मराठी",
  hi: "हिन्दी",
  en: "English",
};

type Dict = {
  appName: string;
  partnerTag: string;
  signInTitle: string;
  signInSubtitle: string;
  signInGoogle: string;
  signingIn: string;
  authError: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  fullName: string;
  phone: string;
  phoneHint: string;
  vehicleType: string;
  vehicleNumber: string;
  stateLabel: string;
  districtLabel: string;
  villageLabel: string;
  detectGps: string;
  gpsDetected: string;
  gpsFailed: string;
  saveProfile: string;
  saving: string;
  online: string;
  offline: string;
  goOnlineHint: string;
  navRadar: string;
  navDeliveries: string;
  navEarnings: string;
  navProfile: string;
  todayDeliveries: string;
  todayEarnings: string;
  dutyStatus: string;
  activeDelivery: string;
  stepPickupTitle: string;
  stepDropTitle: string;
  pickupFromShop: string;
  deliverToFarmer: string;
  call: string;
  whatsapp: string;
  directions: string;
  markPickedUp: string;
  markOutForDelivery: string;
  markDelivered: string;
  enterOtp: string;
  otpPlaceholder: string;
  oneTapHint: string;
  availableOrders: string;
  nearbySubtitle: string;
  noOrdersTitle: string;
  noOrdersSubtitle: string;
  goOnlineNow: string;
  acceptDelivery: string;
  accepting: string;
  deliveryFee: string;
  orderTotal: string;
  itemsCount: string;
  kmAway: string;
  distanceUnknown: string;
  refreshing: string;
  newOrderToast: string;
  filterActive: string;
  filterCompleted: string;
  filterAll: string;
  noDeliveriesYet: string;
  dailyEarnings: string;
  weeklyEarnings: string;
  totalEarnings: string;
  completedCount: string;
  earningsBreakdown: string;
  noEarningsYet: string;
  profileTitle: string;
  editDetails: string;
  updateProfile: string;
  profileUpdated: string;
  notificationsTitle: string;
  notificationsDesc: string;
  allowNotifications: string;
  notificationsAllowed: string;
  notificationsBlocked: string;
  testAlert: string;
  notificationsOn: string;
  notificationsOff: string;
  recentAlerts: string;
  noAlertsYet: string;
  markAllRead: string;
  tapToEnableNotifs: string;
  kycSectionTitle: string;
  aadhaarFront: string;
  aadhaarBack: string;
  selfiePhoto: string;
  uploadPhoto: string;
  changePhoto: string;
  kycRequiredError: string;
  bankSectionTitle: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  upiIdOptional: string;
  acceptTermsLabel: string;
  termsTitle: string;
  privacyTitle: string;
  rulesTitle: string;
  termsRequiredError: string;
  walletBalance: string;
  totalWithdrawn: string;
  withdrawToBank: string;
  enterWithdrawAmount: string;
  withdrawNow: string;
  withdrawing: string;
  withdrawSuccess: string;
  withdrawalHistory: string;
  noWithdrawalsYet: string;
  addBankFirst: string;
  addPersonalAndBankBtn: string;
  addPersonalDetailsBtn: string;
  addBankDetailsBtn: string;
  addVehicleDetailsBtn: string;
  addMissingDetailsPrompt: string;
  withdrawYourEarningsTitle: string;
  withdrawYourEarningsBtn: string;
  insufficientBalance: string;
  fullBalance: string;
  liveTrackingOn: string;
  liveTimeline: string;
  openLiveRoute: string;
  collectPayment: string;
  enterOrderNumber: string;
  lookupOrder: string;
  paymentAmount: string;
  generateQr: string;
  buyerScanQrTitle: string;
  markPaymentReceived: string;
  paymentReceivedBadge: string;
  qrUpiLabel: string;
  incomingOrderTitle: string;
  pickupLocationLabel: string;
  dropLocationLabel: string;
  slideToAccept: string;
  slideToReject: string;
  slideHint: string;
  orderRejectedToast: string;
  openTurnByTurn: string;
  routeMapTitle: string;
  previewOrderAlert: string;
  installApp: string;
  installDesc: string;
  installedBadge: string;
  appearance: string;
  lightMode: string;
  darkMode: string;
  signOut: string;
  vehicleOptions: Record<VehicleType, string>;
  statusLabels: Record<DeliveryStatus, string>;
  orderAlreadyClaimed: string;
  activeOrderExists: string;
  invalidOtp: string;
  codWalletTitle: string;
  payableToCompanyLabel: string;
  codLimitLabel: string;
  codCashSettledLabel: string;
  codLimitExceededTitle: string;
  codLimitExceededDesc: string;
  settleCodOnlineBtn: string;
  settleAmountBtn: string;
  advanceCreditLabel: string;
  generateQrToPayCompanyBtn: string;
  codQrKeepCashHint: string;
  payFullCodBtn: string;
  codSettleUpiTitle: string;
  codSettleNetBankingTitle: string;
  codSettleBillDeskTitle: string;
  confirmCodSettlementBtn: string;
  codSettledSuccessToast: string;
  codSettlementHistoryTitle: string;
  weeklyDeductionBannerTitle: string;
  grossEarnedLabel: string;
  codDeductedLabel: string;
  netBankPayoutLabel: string;
  rateCardTitle: string;
  rateCardSubtitle: string;
  basePayLabel: string;
  longDistancePayLabel: string;
  surgePayLabel: string;
  dailySlabsLabel: string;
  weeklySlabsLabel: string;
  firstPlusLastMileLabel: string;
  incentivesProgressTitle: string;
  todayBonusEarnedLabel: string;
  nextSlabTargetLabel: string;
  orderValuePayLabel: string;
  incentivesAndRateCardRowTitle: string;
  referAndEarnTitle: string;
  referAndEarnSubtitle: string;
  referralCodeLabel: string;
  copyCodeBtn: string;
  copiedToast: string;
  shareReferralBtn: string;
  helpSupportTitle: string;
  helpSupportSubtitle: string;
  contactEmailLabel: string;
  whatsappSupportBtn: string;
  faqTitle: string;
  weeklyCompletedLabel: string;
  backToProfileBtn: string;
};

export const TRANSLATIONS: Record<Lang, Dict> = {
  mr: {
    appName: "मीकिसान डिलिव्हरी",
    partnerTag: "डिलिव्हरी पार्टनर",
    signInTitle: "मीकिसान डिलिव्हरी पार्टनरमध्ये स्वागत आहे",
    signInSubtitle:
      "जवळच्या कृषी दुकानांमधून शेतकऱ्यांपर्यंत खते, बियाणे व औषधे पोहोचवा आणि दररोज कमाई करा.",
    signInGoogle: "Google ने लॉगिन करा",
    signingIn: "लॉगिन होत आहे...",
    authError: "लॉगिन करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.",
    onboardingTitle: "पार्टनर नोंदणी पूर्ण करा",
    onboardingSubtitle:
      "महाराष्ट्र, गोवा आणि कर्नाटकमध्ये ऑर्डर मिळवण्यासाठी तुमची माहिती भरा.",
    fullName: "पूर्ण नाव",
    phone: "१० अंकी मोबाईल नंबर",
    phoneHint: "उदा. 9876543210",
    vehicleType: "वाहनाचा प्रकार",
    vehicleNumber: "वाहन क्रमांक",
    stateLabel: "राज्य",
    districtLabel: "जिल्हा",
    villageLabel: "गाव / शहर",
    detectGps: "GPS ने लोकेशन शोधा",
    gpsDetected: "GPS लोकेशन मिळाले",
    gpsFailed: "GPS उपलब्ध नाही, कृपया जिल्हा निवडा",
    saveProfile: "नोंदणी जतन करा आणि सुरू करा",
    saving: "जतन होत आहे...",
    online: "ऑनलाइन",
    offline: "ऑफलाइन",
    goOnlineHint: "नवीन ऑर्डर मिळवण्यासाठी ऑनलाइन या",
    navRadar: "रडार",
    navDeliveries: "ऑर्डर्स",
    navEarnings: "कमाई",
    navProfile: "प्रोफाइल",
    todayDeliveries: "आजच्या डिलिव्हरी",
    todayEarnings: "आजची कमाई",
    dutyStatus: "ड्युटी स्थिती",
    activeDelivery: "सक्रिय डिलिव्हरी",
    stepPickupTitle: "पायरी १: कृषी दुकानातून माल घ्या",
    stepDropTitle: "पायरी २: शेतकऱ्याकडे पोहोचवा",
    pickupFromShop: "दुकान",
    deliverToFarmer: "शेतकरी",
    call: "कॉल",
    whatsapp: "व्हॉट्सॲप",
    directions: "नकाशा",
    markPickedUp: "माल ताब्यात घेतला (Picked Up)",
    markOutForDelivery: "निघालो आहे (Out for Delivery)",
    markDelivered: "डिलिव्हरी पूर्ण करा",
    enterOtp: "४ अंकी डिलिव्हरी OTP टाका",
    otpPlaceholder: "OTP (उदा. 1234)",
    oneTapHint: "OTP नसल्यास थेट कन्फर्म करा",
    availableOrders: "जवळच्या नवीन ऑर्डर्स",
    nearbySubtitle: "अंतरानुसार क्रमवारी",
    noOrdersTitle: "सध्या नवीन ऑर्डर उपलब्ध नाही",
    noOrdersSubtitle: "ऑनलाइन राहा — दुकानदाराने ऑर्डर स्वीकारताच येथे अलर्ट येईल.",
    goOnlineNow: "ड्युटी ऑनलाइन करा",
    acceptDelivery: "डिलिव्हरी स्वीकारा",
    accepting: "स्वीकारत आहे...",
    deliveryFee: "डिलिव्हरी शुल्क",
    orderTotal: "ऑर्डर रक्कम",
    itemsCount: "वस्तू",
    kmAway: "किमी",
    distanceUnknown: "अंतर उपलब्ध नाही",
    refreshing: "रिफ्रेश होत आहे",
    newOrderToast: "नवीन डिलिव्हरी ऑर्डर आली आहे!",
    filterActive: "सक्रिय",
    filterCompleted: "पूर्ण",
    filterAll: "सर्व",
    noDeliveriesYet: "अद्याप कोणत्याही डिलिव्हरी नाहीत.",
    dailyEarnings: "आजची कमाई",
    weeklyEarnings: "७ दिवसांची कमाई",
    totalEarnings: "एकूण कमाई",
    completedCount: "पूर्ण डिलिव्हरी",
    earningsBreakdown: "ऑर्डरनुसार कमाई",
    noEarningsYet: "पूर्ण झालेल्या डिलिव्हरीची कमाई येथे दिसेल.",
    profileTitle: "पार्टनर प्रोफाइल",
    editDetails: "माहिती आणि वाहन बदला",
    updateProfile: "माहिती अपडेट करा",
    profileUpdated: "प्रोफाइल अपडेट झाले!",
    notificationsTitle: "लाइव्ह नोटिफिकेशन अलर्ट",
    notificationsDesc: "नवीन ऑर्डर आल्यावर आवाज आणि नोटिफिकेशन मिळवा.",
    allowNotifications: "नोटिफिकेशन सुरू करा",
    notificationsAllowed: "नोटिफिकेशन्स सुरू आहेत",
    notificationsBlocked: "ब्राउझर सेटिंग्जमधून नोटिफिकेशन सुरू करा",
    testAlert: "चाचणी अलर्ट",
    notificationsOn: "नोटिफिकेशन चालू (ON)",
    notificationsOff: "नोटिफिकेशन बंद (OFF)",
    recentAlerts: "ताज्या ऑर्डर अलर्ट्स",
    noAlertsYet: "सध्या कोणतेही नवीन अलर्ट नाहीत.",
    markAllRead: "सर्व वाचले",
    tapToEnableNotifs: "लाइव्ह ऑर्डर अलर्टसाठी नोटिफिकेशन सुरू करा",
    kycSectionTitle: "KYC कागदपत्रे (आधार व सेल्फी)",
    aadhaarFront: "आधार कार्ड (पुढील बाजू)",
    aadhaarBack: "आधार कार्ड (मागील बाजू)",
    selfiePhoto: "तुमचा सेल्फी फोटो",
    uploadPhoto: "फोटो अपलोड करा",
    changePhoto: "फोटो बदला",
    kycRequiredError: "कृपया आधार फ्रंट, आधार बॅक आणि सेल्फी फोटो अपलोड करा.",
    bankSectionTitle: "बँक खाते तपशील (कमाई काढण्यासाठी)",
    accountHolder: "खातेधारकाचे नाव",
    accountNumber: "बँक खाते क्रमांक",
    ifscCode: "IFSC कोड",
    bankName: "बँकेचे नाव",
    upiIdOptional: "UPI ID (QR पेमेंटसाठी / पर्यायी)",
    acceptTermsLabel: "मी MeKisan च्या अटी व शर्ती, गोपनीयता धोरण आणि रायडर नियम मान्य करतो.",
    termsTitle: "अटी व शर्ती",
    privacyTitle: "गोपनीयता धोरण",
    rulesTitle: "रायडर नियम",
    termsRequiredError: "कृपया अटी व शर्ती आणि नियम मान्य करा.",
    walletBalance: "उपलब्ध वॉलेट शिल्लक",
    totalWithdrawn: "बँकेत काढलेली रक्कम",
    withdrawToBank: "बँक खात्यात पैसे काढा",
    enterWithdrawAmount: "काढायची रक्कम टाका (₹)",
    withdrawNow: "बँकेत ट्रान्सफर करा",
    withdrawing: "ट्रान्सफर होत आहे...",
    withdrawSuccess: "रक्कम तुमच्या बँक खात्यात यशस्वीरित्या ट्रान्सफर झाली!",
    withdrawalHistory: "बँक ट्रान्सफर इतिहास",
    noWithdrawalsYet: "अद्याप कोणतेही पैसे काढलेले नाहीत.",
    addBankFirst: "पैसे काढण्यासाठी आधी प्रोफाइलमध्ये बँक तपशील जोडा.",
    addPersonalAndBankBtn: "तुमची वैयक्तिक आणि बँक माहिती जोडा",
    addPersonalDetailsBtn: "तुमची वैयक्तिक माहिती जोडा",
    addBankDetailsBtn: "तुमची बँक माहिती जोडा",
    addVehicleDetailsBtn: "तुमची वाहन माहिती जोडा",
    addMissingDetailsPrompt: "कमाई काढण्यासाठी खालील अपूर्ण माहिती भरा:",
    withdrawYourEarningsTitle: "तुमची कमाई काढा",
    withdrawYourEarningsBtn: "तुमची कमाई काढा",
    insufficientBalance: "वॉलेटमध्ये पुरेशी शिल्लक नाही.",
    fullBalance: "पूर्ण शिल्लक",
    liveTrackingOn: "लाइव्ह GPS ट्रॅकिंग सुरू",
    liveTimeline: "ऑर्डर लाइव्ह ट्रॅकिंग",
    openLiveRoute: "लाइव्ह नकाशा पहा",
    collectPayment: "खरेदीदाराकडून पेमेंट घ्या (QR)",
    enterOrderNumber: "ऑर्डर नंबर टाका (उदा. MK-1001)",
    lookupOrder: "ऑर्डर शोधा",
    paymentAmount: "पेमेंट रक्कम (₹)",
    generateQr: "QR कोड तयार करा",
    buyerScanQrTitle: "खरेदीदाराने पेमेंटसाठी हा QR स्कॅन करावा",
    markPaymentReceived: "पेमेंट मिळाले (Confirm)",
    paymentReceivedBadge: "पेमेंट प्राप्त ✓",
    qrUpiLabel: "पेमेंट UPI ID",
    incomingOrderTitle: "नवीन ऑर्डर अलर्ट!",
    pickupLocationLabel: "पिकअप ठिकाण (दुकान)",
    dropLocationLabel: "डिलिव्हरी ठिकाण (शेतकरी)",
    slideToAccept: "स्वीकारा →",
    slideToReject: "← नाकारा",
    slideHint: "स्वीकारण्यासाठी उजवीकडे किंवा नाकारण्यासाठी डावीकडे स्लाइड करा",
    orderRejectedToast: "ऑर्डर नाकारली (Skipped).",
    openTurnByTurn: "Google Maps मध्ये मार्ग पहा",
    routeMapTitle: "पिकअप ते डिलिव्हरी मार्ग नकाशा",
    previewOrderAlert: "ऑर्डर अलर्ट स्लाइडर पहा",
    installApp: "अ‍ॅप इन्स्टॉल करा (PWA)",
    installDesc: "होम स्क्रीनवर MeKisan Partner जोडा.",
    installedBadge: "अ‍ॅप इन्स्टॉल मोडमध्ये सुरू आहे",
    appearance: "थीम (Light / Dark)",
    lightMode: "लाईट मोड",
    darkMode: "डार्क मोड",
    signOut: "लॉग आउट करा",
    vehicleOptions: {
      bike: "बाईक",
      scooter: "स्कूटर",
      pickup: "पिकअप",
      tempo: "टेम्पो",
    },
    statusLabels: {
      ready_for_pickup: "पिकअपसाठी तयार",
      assigned: "नियुक्त",
      picked_up: "माल ताब्यात",
      out_for_delivery: "मार्गात आहे",
      delivered: "पोहोचवले",
    },
    orderAlreadyClaimed: "ही ऑर्डर आधीच दुसऱ्या पार्टनरने घेतली आहे.",
    activeOrderExists: "आधी तुमची सध्याची डिलिव्हरी पूर्ण करा.",
    invalidOtp: "चुकीचा OTP. कृपया शेतकऱ्याकडून तपासा.",
    codWalletTitle: "COD कॅश वॉलेट (कंपनीकडे देणे)",
    payableToCompanyLabel: "MeKisan ला द्यायची रक्कम",
    codLimitLabel: "कॅश लिमिट",
    codCashSettledLabel: "जमा केलेली रोख",
    codLimitExceededTitle: "COD कॅश लिमिट पूर्ण झाली — नवीन ऑर्डर्स बंद!",
    codLimitExceededDesc:
      "नवीन ऑर्डर्स सुरू करण्यासाठी खालील UPI, नेट बँकिंग किंवा BillDesk द्वारे थकीत कॅश त्वरित भरा.",
    settleCodOnlineBtn: "ऑनलाइन पैसे जमा करा",
    settleAmountBtn: "रक्कम सेटल करा (Settle Amount)",
    advanceCreditLabel: "अॅडव्हान्स जमा शिल्लक",
    generateQrToPayCompanyBtn: "कंपनीला पे करण्यासाठी QR तयार करा",
    codQrKeepCashHint: "हा QR GPay / PhonePe ने स्कॅन करून कंपनीला जमा करा व रोख कॅश स्वतःकडे ठेवा.",
    payFullCodBtn: "संपूर्ण रक्कम भरा",
    codSettleUpiTitle: "UPI (GPay / PhonePe / Paytm)",
    codSettleNetBankingTitle: "नेट बँकिंग / डेबिट कार्ड",
    codSettleBillDeskTitle: "BillDesk / Airtel-Jio Payments Bank",
    confirmCodSettlementBtn: "पेमेंट पूर्ण करा व सेटल करा ✓",
    codSettledSuccessToast: "COD रोख यशस्वीरित्या जमा झाली! नवीन ऑर्डर्स सुरू आहेत.",
    codSettlementHistoryTitle: "COD सेटलमेंट इतिहास",
    weeklyDeductionBannerTitle: "साप्ताहिक पे-आउट ऑटो-कपात नियम",
    grossEarnedLabel: "एकूण कमाई",
    codDeductedLabel: "COD कॅश वजा",
    netBankPayoutLabel: "निव्वळ बँक पेमेंट",
    rateCardTitle: "मीकिसान पार्टनर रेट कार्ड",
    rateCardSubtitle: "बेस पे + लांब अंतर (फर्स्ट + लास्ट माईल) + सर्ज व इन्सेंटिव्ह",
    basePayLabel: "बेस पे (पहिले ५ किमी)",
    longDistancePayLabel: "लांब अंतर पे (५ किमी नंतर)",
    surgePayLabel: "फिक्स सर्ज बोनस (Surge)",
    dailySlabsLabel: "दैनिक ऑर्डर टप्पे (Daily Slabs)",
    weeklySlabsLabel: "साप्ताहिक ऑर्डर बोनस",
    firstPlusLastMileLabel: "एकूण प्रवास (दुकान + शेतकरी)",
    incentivesProgressTitle: "आजचे इन्सेंटिव्ह व स्लॅब प्रगती",
    todayBonusEarnedLabel: "आजचा मिळालेला बोनस",
    nextSlabTargetLabel: "पुढील टप्पा",
    orderValuePayLabel: "ऑर्डर मूल्य बोनस (प्रति ₹५००)",
    incentivesAndRateCardRowTitle: "दैनिक इन्सेंटिव्ह, ऑर्डर स्लॅब व रेट कार्ड",
    referAndEarnTitle: "रेफर अँड अर्न (Refer & Earn)",
    referAndEarnSubtitle: "मित्रांना आमंत्रित करा आणि बोनस कमवा",
    referralCodeLabel: "तुमचा रेफरल कोड",
    copyCodeBtn: "कोड कॉपी करा",
    copiedToast: "रेफरल कोड कॉपी केला!",
    shareReferralBtn: "WhatsApp वर शेअर करा",
    helpSupportTitle: "मदत व सपोर्ट (Help & Support)",
    helpSupportSubtitle: "पेमेंट, COD वॉलेट आणि डिलिव्हरीसाठी तात्काळ मदत",
    contactEmailLabel: "सपोर्ट ईमेल",
    whatsappSupportBtn: "सपोर्ट ईमेल / मेसेज पाठवा",
    faqTitle: "महत्त्वाची माहिती (FAQ)",
    weeklyCompletedLabel: "या आठवड्यातील पूर्ण ऑर्डर्स",
    backToProfileBtn: "प्रोफाइलवर परत जा",
  },
  hi: {
    appName: "मीकिसान डिलीवरी",
    partnerTag: "डिलीवरी पार्टनर",
    signInTitle: "मीकिसान डिलीवरी पार्टनर में आपका स्वागत है",
    signInSubtitle:
      "नजदीकी कृषि दुकानों से किसानों तक खाद, बीज व दवाइयां पहुंचाएं और रोज़ कमाई करें।",
    signInGoogle: "Google से साइन इन करें",
    signingIn: "साइन इन हो रहा है...",
    authError: "साइन इन में समस्या आई। कृपया पुनः प्रयास करें।",
    onboardingTitle: "पार्टनर प्रोफ़ाइल पूरा करें",
    onboardingSubtitle:
      "महाराष्ट्र, गोवा और कर्नाटक में डिलीवरी ऑर्डर पाने के लिए विवरण भरें।",
    fullName: "पूरा नाम",
    phone: "10 अंकों का मोबाइल नंबर",
    phoneHint: "उदा. 9876543210",
    vehicleType: "वाहन का प्रकार",
    vehicleNumber: "वाहन नंबर",
    stateLabel: "राज्य",
    districtLabel: "जिला",
    villageLabel: "गांव / शहर",
    detectGps: "GPS से लोकेशन खोजें",
    gpsDetected: "GPS लोकेशन मिल गई",
    gpsFailed: "GPS उपलब्ध नहीं, कृपया जिला चुनें",
    saveProfile: "प्रोफ़ाइल सहेजें और शुरू करें",
    saving: "सहेजा जा रहा है...",
    online: "ऑनलाइन",
    offline: "ऑफ़लाइन",
    goOnlineHint: "नए ऑर्डर पाने के लिए ऑनलाइन आएं",
    navRadar: "रडार",
    navDeliveries: "ऑर्डर्स",
    navEarnings: "कमाई",
    navProfile: "प्रोफ़ाइल",
    todayDeliveries: "आज की डिलीवरी",
    todayEarnings: "आज की कमाई",
    dutyStatus: "ड्यूटी स्थिति",
    activeDelivery: "सक्रिय डिलीवरी",
    stepPickupTitle: "चरण 1: कृषि दुकान से पिकअप करें",
    stepDropTitle: "चरण 2: किसान को डिलीवर करें",
    pickupFromShop: "दुकान",
    deliverToFarmer: "किसान",
    call: "कॉल",
    whatsapp: "व्हाट्सऐप",
    directions: "मैप",
    markPickedUp: "पिकअप हो गया (Picked Up)",
    markOutForDelivery: "रास्ते में हूं (Out for Delivery)",
    markDelivered: "डिलीवरी पूर्ण करें",
    enterOtp: "4 अंकों का डिलीवरी OTP दर्ज करें",
    otpPlaceholder: "OTP (उदा. 1234)",
    oneTapHint: "OTP न होने पर सीधे कन्फर्म करें",
    availableOrders: "नजदीकी उपलब्ध ऑर्डर्स",
    nearbySubtitle: "दूरी के अनुसार क्रमबद्ध",
    noOrdersTitle: "अभी कोई नया ऑर्डर उपलब्ध नहीं है",
    noOrdersSubtitle: "ऑनलाइन रहें — दुकान द्वारा ऑर्डर स्वीकार करते ही अलर्ट मिलेगा।",
    goOnlineNow: "ड्यूटी ऑनलाइन करें",
    acceptDelivery: "डिलीवरी स्वीकार करें",
    accepting: "स्वीकार हो रहा है...",
    deliveryFee: "डिलीवरी शुल्क",
    orderTotal: "ऑर्डर राशि",
    itemsCount: "आइटम",
    kmAway: "किमी",
    distanceUnknown: "दूरी अज्ञात",
    refreshing: "अपडेट हो रहा है",
    newOrderToast: "नया डिलीवरी ऑर्डर आया है!",
    filterActive: "सक्रिय",
    filterCompleted: "पूर्ण",
    filterAll: "सभी",
    noDeliveriesYet: "अभी तक कोई डिलीवरी नहीं।",
    dailyEarnings: "आज की कमाई",
    weeklyEarnings: "साप्ताहिक कमाई",
    totalEarnings: "कुल कमाई",
    completedCount: "पूर्ण डिलीवरी",
    earningsBreakdown: "ऑर्डर के अनुसार कमाई",
    noEarningsYet: "पूर्ण डिलीवरी की कमाई यहां दिखेगी।",
    profileTitle: "पार्टनर प्रोफ़ाइल",
    editDetails: "विवरण और वाहन अपडेट करें",
    updateProfile: "प्रोफ़ाइल अपडेट करें",
    profileUpdated: "प्रोफ़ाइल अपडेट हो गया!",
    notificationsTitle: "लाइव नोटिफिकेशन अलर्ट",
    notificationsDesc: "नया ऑर्डर आने पर ध्वनि और अलर्ट पाएं।",
    allowNotifications: "नोटिफिकेशन चालू करें",
    notificationsAllowed: "नोटिफिकेशन चालू हैं",
    notificationsBlocked: "ब्राउज़र सेटिंग से नोटिफिकेशन अनुमति दें",
    testAlert: "टेस्ट अलर्ट",
    notificationsOn: "नोटिफिकेशन चालू (ON)",
    notificationsOff: "नोटिफिकेशन बंद (OFF)",
    recentAlerts: "हाल के ऑर्डर अलर्ट",
    noAlertsYet: "अभी कोई नया अलर्ट नहीं है।",
    markAllRead: "सभी पढ़ें",
    tapToEnableNotifs: "लाइव ऑर्डर अलर्ट के लिए नोटिफिकेशन चालू करें",
    kycSectionTitle: "KYC दस्तावेज़ (आधार और सेल्फी)",
    aadhaarFront: "आधार कार्ड (सामने)",
    aadhaarBack: "आधार कार्ड (पीछे)",
    selfiePhoto: "आपकी सेल्फी फोटो",
    uploadPhoto: "फोटो अपलोड करें",
    changePhoto: "फोटो बदलें",
    kycRequiredError: "कृपया आधार फ्रंट, आधार बैक और सेल्फी अपलोड करें।",
    bankSectionTitle: "बैंक खाता विवरण (कमाई निकालने हेतु)",
    accountHolder: "खाताधारक का नाम",
    accountNumber: "बैंक खाता नंबर",
    ifscCode: "IFSC कोड",
    bankName: "बैंक का नाम",
    upiIdOptional: "UPI ID (QR पेमेंट हेतु / वैकल्पिक)",
    acceptTermsLabel: "मैं MeKisan की नियम व शर्तें, गोपनीयता नीति और राइडर नियम स्वीकार करता हूं।",
    termsTitle: "नियम व शर्तें",
    privacyTitle: "गोपनीयता नीति",
    rulesTitle: "राइडर नियम",
    termsRequiredError: "कृपया नियम व शर्तें स्वीकार करें।",
    walletBalance: "उपलब्ध वॉलेट बैलेंस",
    totalWithdrawn: "बैंक में निकाली राशि",
    withdrawToBank: "बैंक खाते में पैसे निकालें",
    enterWithdrawAmount: "निकालने की राशि दर्ज करें (₹)",
    withdrawNow: "बैंक में ट्रांसफर करें",
    withdrawing: "ट्रांसफर हो रहा है...",
    withdrawSuccess: "राशि आपके बैंक खाते में सफलतापूर्वक ट्रांसफर हो गई!",
    withdrawalHistory: "बैंक ट्रांसफर इतिहास",
    noWithdrawalsYet: "अभी तक कोई निकासी नहीं हुई है।",
    addBankFirst: "पैसे निकालने के लिए पहले प्रोफ़ाइल में बैंक विवरण जोड़ें।",
    addPersonalAndBankBtn: "अपना व्यक्तिगत और बैंक विवरण जोड़ें",
    addPersonalDetailsBtn: "अपना व्यक्तिगत विवरण जोड़ें",
    addBankDetailsBtn: "अपना बैंक विवरण जोड़ें",
    addVehicleDetailsBtn: "अपना वाहन विवरण जोड़ें",
    addMissingDetailsPrompt: "अपनी कमाई निकालने के लिए नीचे दी गई अधूरी जानकारी भरें:",
    withdrawYourEarningsTitle: "अपनी कमाई निकालें",
    withdrawYourEarningsBtn: "अपनी कमाई निकालें",
    insufficientBalance: "वॉलेट में पर्याप्त बैलेंस नहीं है।",
    fullBalance: "पूरा बैलेंस",
    liveTrackingOn: "लाइव GPS ट्रैकिंग चालू",
    liveTimeline: "ऑर्डर लाइव ट्रैकिंग",
    openLiveRoute: "लाइव रूट देखें",
    collectPayment: "ग्राहक से पेमेंट लें (QR)",
    enterOrderNumber: "ऑर्डर नंबर दर्ज करें (उदा. MK-1001)",
    lookupOrder: "ऑर्डर खोजें",
    paymentAmount: "पेमेंट राशि (₹)",
    generateQr: "QR कोड बनाएं",
    buyerScanQrTitle: "भुगतान के लिए ग्राहक इस QR को स्कैन करें",
    markPaymentReceived: "पेमेंट प्राप्त हुआ (Confirm)",
    paymentReceivedBadge: "पेमेंट प्राप्त ✓",
    qrUpiLabel: "पेमेंट UPI ID",
    incomingOrderTitle: "नया ऑर्डर अलर्ट!",
    pickupLocationLabel: "पिकअप स्थान (दुकान)",
    dropLocationLabel: "डिलीवरी स्थान (किसान)",
    slideToAccept: "स्वीकारें →",
    slideToReject: "← अस्वीकार",
    slideHint: "स्वीकार करने के लिए दाएं या अस्वीकार करने के लिए बाएं स्लाइड करें",
    orderRejectedToast: "ऑर्डर अस्वीकार किया गया।",
    openTurnByTurn: "Google Maps में रास्ता देखें",
    routeMapTitle: "पिकअप से डिलीवरी रूट मैप",
    previewOrderAlert: "ऑर्डर अलर्ट स्लाइडर देखें",
    installApp: "ऐप इंस्टॉल करें (PWA)",
    installDesc: "होम स्क्रीन पर MeKisan Partner जोड़ें।",
    installedBadge: "ऐप इंस्टॉल मोड में चल रहा है",
    appearance: "थीम (Light / Dark)",
    lightMode: "लाइट मोड",
    darkMode: "डार्क मोड",
    signOut: "साइन आउट करें",
    vehicleOptions: {
      bike: "बाइक",
      scooter: "स्कूटर",
      pickup: "पिकअप",
      tempo: "टेम्पो",
    },
    statusLabels: {
      ready_for_pickup: "पिकअप के लिए तैयार",
      assigned: "नियुक्त",
      picked_up: "पिकअप हो गया",
      out_for_delivery: "डिलीवरी के लिए निकला",
      delivered: "डिलीवर हो गया",
    },
    orderAlreadyClaimed: "यह ऑर्डर पहले ही किसी अन्य पार्टनर द्वारा लिया जा चुका है।",
    activeOrderExists: "पहले अपनी मौजूदा डिलीवरी पूरी करें।",
    invalidOtp: "गलत OTP। कृपया किसान से जांचें।",
    codWalletTitle: "COD कैश वॉलेट (कंपनी को देय)",
    payableToCompanyLabel: "MeKisan को देने वाले पैसे",
    codLimitLabel: "कैश लिमिट",
    codCashSettledLabel: "सेटल किया गया कैश",
    codLimitExceededTitle: "COD कैश लिमिट पूरी हो गई — नए ऑर्डर बंद!",
    codLimitExceededDesc:
      "नए ऑर्डर दोबारा शुरू करने के लिए UPI, नेट बैंकिंग या BillDesk से कैश तुरंत जमा करें।",
    settleCodOnlineBtn: "ऑनलाइन पैसे जमा करें",
    settleAmountBtn: "राशि सेटल करें (Settle Amount)",
    advanceCreditLabel: "एडवांस जमा बैलेंस",
    generateQrToPayCompanyBtn: "कंपनी को भुगतान के लिए QR बनाएं",
    codQrKeepCashHint: "इस QR को GPay / PhonePe से स्कैन करके कंपनी को दें और कैश अपने पास रखें।",
    payFullCodBtn: "पूरी राशि भरें",
    codSettleUpiTitle: "UPI (GPay / PhonePe / Paytm)",
    codSettleNetBankingTitle: "नेट बैंकिंग / डेबिट कार्ड",
    codSettleBillDeskTitle: "BillDesk / Airtel-Jio Payments Bank",
    confirmCodSettlementBtn: "भुगतान पूरा करें और सेटल करें ✓",
    codSettledSuccessToast: "COD कैश सफलतापूर्वक सेटल हो गया! नए ऑर्डर चालू हैं।",
    codSettlementHistoryTitle: "COD सेटलमेंट इतिहास",
    weeklyDeductionBannerTitle: "वीकली पे-आउट से ऑटो-कटौती",
    grossEarnedLabel: "कुल कमाई",
    codDeductedLabel: "COD कैश कटौती",
    netBankPayoutLabel: "नेट बैंक भुगतान",
    rateCardTitle: "मीकिसान पार्टनर रेट कार्ड",
    rateCardSubtitle: "बेस पे + लंबी दूरी (फर्स्ट + लास्ट माइल) + सर्ज और इंसेंटिव",
    basePayLabel: "बेस पे (पहले 5 किमी)",
    longDistancePayLabel: "लंबी दूरी पे (5 किमी के बाद)",
    surgePayLabel: "फिक्स सर्ज बोनस (Surge)",
    dailySlabsLabel: "दैनिक ऑर्डर स्लैब (Daily Slabs)",
    weeklySlabsLabel: "साप्ताहिक ऑर्डर बोनस",
    firstPlusLastMileLabel: "कुल दूरी (दुकान + किसान)",
    incentivesProgressTitle: "आज का इंसेंटिव व स्लैब टारगेट",
    todayBonusEarnedLabel: "आज मिला बोनस",
    nextSlabTargetLabel: "अगला लक्ष्य",
    orderValuePayLabel: "ऑर्डर मूल्य बोनस (प्रति ₹500)",
    incentivesAndRateCardRowTitle: "दैनिक इंसेंटिव, ऑर्डर स्लैब व रेट कार्ड",
    referAndEarnTitle: "रेफर एंड अर्न (Refer & Earn)",
    referAndEarnSubtitle: "साथी पार्टनर जोड़ें और बोनस कमाएं",
    referralCodeLabel: "आपका रेफरल कोड",
    copyCodeBtn: "कोड कॉपी करें",
    copiedToast: "रेफरल कोड कॉपी हो गया!",
    shareReferralBtn: "WhatsApp पर शेयर करें",
    helpSupportTitle: "सहायता व सपोर्ट (Help & Support)",
    helpSupportSubtitle: "पेमेंट, COD वॉलेट और डिलीवरी के लिए तुरंत सहायता",
    contactEmailLabel: "सपोर्ट ईमेल",
    whatsappSupportBtn: "सपोर्ट टीम को संपर्क करें",
    faqTitle: "अक्सर पूछे जाने वाले प्रश्न (FAQ)",
    weeklyCompletedLabel: "इस सप्ताह पूर्ण ऑर्डर्स",
    backToProfileBtn: "प्रोफ़ाइल पर वापस जाएं",
  },
  en: {
    appName: "MeKisan Delivery",
    partnerTag: "Delivery Partner",
    signInTitle: "Welcome to MeKisan Delivery Partner",
    signInSubtitle:
      "Deliver seeds, fertilizers, and crop protection from nearby agro shops directly to farmers.",
    signInGoogle: "Continue with Google",
    signingIn: "Signing in...",
    authError: "Could not complete sign-in. Please try again.",
    onboardingTitle: "Complete Partner Onboarding",
    onboardingSubtitle:
      "Set up your profile and vehicle details to receive orders across Maharashtra, Goa & Karnataka.",
    fullName: "Full Name",
    phone: "10-digit Mobile Number",
    phoneHint: "e.g. 9876543210",
    vehicleType: "Vehicle Type",
    vehicleNumber: "Vehicle Number",
    stateLabel: "State",
    districtLabel: "District",
    villageLabel: "Village / Town",
    detectGps: "Detect GPS Location",
    gpsDetected: "GPS location captured",
    gpsFailed: "GPS unavailable, please select district",
    saveProfile: "Save & Start Delivering",
    saving: "Saving...",
    online: "Online",
    offline: "Offline",
    goOnlineHint: "Switch Online to receive nearby delivery orders",
    navRadar: "Radar",
    navDeliveries: "Orders",
    navEarnings: "Earnings",
    navProfile: "Profile",
    todayDeliveries: "Today's Trips",
    todayEarnings: "Today's Earnings",
    dutyStatus: "Duty Status",
    activeDelivery: "Active Delivery",
    stepPickupTitle: "Step 1: Pickup from Agro Shop",
    stepDropTitle: "Step 2: Deliver to Farmer",
    pickupFromShop: "Agro Shop",
    deliverToFarmer: "Farmer",
    call: "Call",
    whatsapp: "WhatsApp",
    directions: "Directions",
    markPickedUp: "Mark Picked Up",
    markOutForDelivery: "Mark Out for Delivery",
    markDelivered: "Mark Delivered",
    enterOtp: "Enter 4-digit Delivery OTP",
    otpPlaceholder: "OTP (e.g. 1234)",
    oneTapHint: "Tap confirm if OTP is not required",
    availableOrders: "Available Nearby Orders",
    nearbySubtitle: "Sorted by distance",
    noOrdersTitle: "No nearby delivery orders right now",
    noOrdersSubtitle: "Stay Online — you'll get an instant alert as soon as a shop accepts an order.",
    goOnlineNow: "Go Online Now",
    acceptDelivery: "Accept Delivery",
    accepting: "Claiming...",
    deliveryFee: "Delivery Fee",
    orderTotal: "Order Total",
    itemsCount: "Items",
    kmAway: "km",
    distanceUnknown: "Distance N/A",
    refreshing: "Live sync",
    newOrderToast: "New delivery order ready for pickup!",
    filterActive: "Active",
    filterCompleted: "Completed",
    filterAll: "All",
    noDeliveriesYet: "No deliveries found in this filter.",
    dailyEarnings: "Today's Earnings",
    weeklyEarnings: "This Week (7d)",
    totalEarnings: "Total Earnings",
    completedCount: "Completed Deliveries",
    earningsBreakdown: "Per-Order Breakdown",
    noEarningsYet: "Completed delivery earnings will appear here.",
    profileTitle: "Partner Profile",
    editDetails: "Edit Partner & Vehicle Info",
    updateProfile: "Save Changes",
    profileUpdated: "Profile updated successfully!",
    notificationsTitle: "Live Order Notifications",
    notificationsDesc: "Get sound chime & browser alerts for new accepted orders.",
    allowNotifications: "Allow Notifications",
    notificationsAllowed: "Notifications enabled",
    notificationsBlocked: "Notifications blocked in browser settings",
    testAlert: "Test Alert",
    notificationsOn: "Notifications ON",
    notificationsOff: "Notifications OFF",
    recentAlerts: "Recent Order Alerts",
    noAlertsYet: "No order alerts yet.",
    markAllRead: "Mark read",
    tapToEnableNotifs: "Tap to enable live order notifications",
    kycSectionTitle: "KYC Verification (Aadhaar & Selfie)",
    aadhaarFront: "Aadhaar Card (Front)",
    aadhaarBack: "Aadhaar Card (Back)",
    selfiePhoto: "Live Selfie Photo",
    uploadPhoto: "Upload Photo",
    changePhoto: "Change Photo",
    kycRequiredError: "Please upload Aadhaar front, Aadhaar back, and your selfie.",
    bankSectionTitle: "Bank Details (For Wallet Payouts)",
    accountHolder: "Account Holder Name",
    accountNumber: "Bank Account Number",
    ifscCode: "IFSC Code",
    bankName: "Bank Name",
    upiIdOptional: "UPI ID (For Buyer QR / Optional)",
    acceptTermsLabel: "I agree to MeKisan Terms & Conditions, Privacy Policy, and Partner Rules.",
    termsTitle: "Terms & Conditions",
    privacyTitle: "Privacy Policy",
    rulesTitle: "Partner Rules",
    termsRequiredError: "Please accept Terms & Conditions and Partner Rules.",
    walletBalance: "Available Wallet Balance",
    totalWithdrawn: "Transferred to Bank",
    withdrawToBank: "Withdraw to Bank Account",
    enterWithdrawAmount: "Enter amount to withdraw (₹)",
    withdrawNow: "Transfer to Bank",
    withdrawing: "Transferring...",
    withdrawSuccess: "Amount transferred from wallet to your bank account!",
    withdrawalHistory: "Bank Transfer History",
    noWithdrawalsYet: "No bank withdrawals yet.",
    addBankFirst: "Add your bank account details in Profile first to withdraw.",
    addPersonalAndBankBtn: "Add Your Personal & Bank Details",
    addPersonalDetailsBtn: "Add Your Personal Details",
    addBankDetailsBtn: "Add Your Bank Details",
    addVehicleDetailsBtn: "Add Your Vehicle Details",
    addMissingDetailsPrompt: "Complete the missing details below to withdraw your earnings:",
    withdrawYourEarningsTitle: "Withdraw Your Earnings",
    withdrawYourEarningsBtn: "Withdraw Your Earnings",
    insufficientBalance: "Insufficient wallet balance.",
    fullBalance: "Full Balance",
    liveTrackingOn: "Live GPS Tracking Active",
    liveTimeline: "Live Order Tracking",
    openLiveRoute: "Open Live Route",
    collectPayment: "Collect Buyer Payment (QR)",
    enterOrderNumber: "Enter Order Number (e.g. MK-1001)",
    lookupOrder: "Find Order",
    paymentAmount: "Payment Amount (₹)",
    generateQr: "Generate QR Code",
    buyerScanQrTitle: "Buyer can scan & pay via any UPI app",
    markPaymentReceived: "Mark Payment Received",
    paymentReceivedBadge: "Payment Received ✓",
    qrUpiLabel: "Receiving UPI ID",
    incomingOrderTitle: "New Order Placed!",
    pickupLocationLabel: "Pickup Location (Shop)",
    dropLocationLabel: "Deliver To (Farmer)",
    slideToAccept: "Accept →",
    slideToReject: "← Reject",
    slideHint: "Slide right to Accept or left to Reject",
    orderRejectedToast: "Order skipped / rejected.",
    openTurnByTurn: "Open Turn-by-Turn Route",
    routeMapTitle: "Pickup → Delivery Direction Map",
    previewOrderAlert: "Preview Order Slider",
    installApp: "Install Partner App (PWA)",
    installDesc: "Add MeKisan Partner to your home screen for instant radar access.",
    installedBadge: "Running in installed app mode",
    appearance: "Appearance (Light / Dark)",
    lightMode: "Light Mode",
    darkMode: "Dark Mode",
    signOut: "Sign Out",
    vehicleOptions: {
      bike: "Bike",
      scooter: "Scooter",
      pickup: "Pickup",
      tempo: "Tempo",
    },
    statusLabels: {
      ready_for_pickup: "Ready for Pickup",
      assigned: "Assigned",
      picked_up: "Picked Up",
      out_for_delivery: "Out for Delivery",
      delivered: "Delivered",
    },
    orderAlreadyClaimed: "This order was already claimed by another partner.",
    activeOrderExists: "Please complete your active delivery first.",
    invalidOtp: "Incorrect OTP. Please verify with the farmer.",
    codWalletTitle: "COD Cash Wallet (Payable to MeKisan)",
    payableToCompanyLabel: "Payable to MeKisan",
    codLimitLabel: "Cash Limit",
    codCashSettledLabel: "Total Settled",
    codLimitExceededTitle: "COD Limit Reached — New Orders Paused!",
    codLimitExceededDesc:
      "Clear your floating COD cash via UPI, Net Banking, or BillDesk below to resume getting new orders immediately.",
    settleCodOnlineBtn: "Settle COD Cash Online",
    settleAmountBtn: "Settle Amount",
    advanceCreditLabel: "Advance Paid Credit",
    generateQrToPayCompanyBtn: "Generate QR to Pay Company",
    codQrKeepCashHint: "Pay via GPay / PhonePe QR to settle company dues & keep your collected cash.",
    payFullCodBtn: "Pay Full Payable",
    codSettleUpiTitle: "UPI (GPay / PhonePe / Paytm)",
    codSettleNetBankingTitle: "Net Banking / Debit Card",
    codSettleBillDeskTitle: "BillDesk / Airtel-Jio Payments Bank",
    confirmCodSettlementBtn: "Confirm Payment & Settle ✓",
    codSettledSuccessToast: "COD cash settled! New orders are unlocked.",
    codSettlementHistoryTitle: "COD Settlement History",
    weeklyDeductionBannerTitle: "Weekly Payout Auto-Deduction",
    grossEarnedLabel: "Total Earned",
    codDeductedLabel: "COD Cash Deducted",
    netBankPayoutLabel: "Net Bank Payout",
    rateCardTitle: "MeKisan Partner Rate Card",
    rateCardSubtitle: "Base Pay + Long Distance (First + Last Mile) + Surge & Slabs",
    basePayLabel: "Base Pay (First 5 km)",
    longDistancePayLabel: "Long Distance Pay (>5 km)",
    surgePayLabel: "Fixed Surge Pay",
    dailySlabsLabel: "Daily Order Slabs",
    weeklySlabsLabel: "Weekly Order Bonus",
    firstPlusLastMileLabel: "Total Trip (First + Last Mile)",
    incentivesProgressTitle: "Daily Incentives & Slab Progress",
    todayBonusEarnedLabel: "Today's Bonus Earned",
    nextSlabTargetLabel: "Next Target",
    orderValuePayLabel: "Order Value Bonus (per ₹500)",
    incentivesAndRateCardRowTitle: "Daily Incentives, Slabs & Rate Card",
    referAndEarnTitle: "Refer & Earn",
    referAndEarnSubtitle: "Invite fellow riders & earn referral rewards",
    referralCodeLabel: "Your Referral Code",
    copyCodeBtn: "Copy Code",
    copiedToast: "Referral code copied!",
    shareReferralBtn: "Share via WhatsApp",
    helpSupportTitle: "Help & Support",
    helpSupportSubtitle: "Quick help for COD wallet, payouts & trips",
    contactEmailLabel: "Support Email",
    whatsappSupportBtn: "Contact Support Team",
    faqTitle: "Quick Help & FAQs",
    weeklyCompletedLabel: "Weekly Completed Orders",
    backToProfileBtn: "Back to Profile",
  },
};
