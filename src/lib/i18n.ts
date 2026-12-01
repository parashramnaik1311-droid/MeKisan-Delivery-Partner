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
  },
};
