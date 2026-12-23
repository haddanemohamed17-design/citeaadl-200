import { Lang } from "./types";

export interface Dictionary {
  appName: string;
  appSubtitle: string;
  platformTitle: string;
  platformSetupTitle: string;
  platformSetupSubtitle: string;
  buildingLabel: string;
  buildingsTotalRow: string;
  username: string;
  password: string;
  confirmPassword: string;
  rememberOnDevice: string;
  rememberHint: string;
  signInBtn: string;
  createAccountBtn: string;
  signOutBtn: string;
  changePasswordBtn: string;
  currentPassword: string;
  newPassword: string;
  passwordChangedMsg: string;
  invalidCredentialsMsg: string;
  passwordMismatchMsg: string;
  passwordShortMsg: string;
  usernameRequiredMsg: string;
  displayName: string;
  nav: {
    dashboard: string;
    residents: string;
    arrears: string;
    receipts: string;
    expenses: string;
    statements: string;
    settings: string;
  };
  metrics: {
    previousBalance: string;
    remainingBalance: string;
    subscriptions: string;
    expenses: string;
    subscribersRatio: string;
    collectionRate: string;
    expenseRatio: string;
    expectedTotal: string;
    currentCollected: string;
    arrearsCollected: string;
    advanceCollected: string;
    netFlow: string;
    closingBalance: string;
    activeReceipts: string;
    cancelledReceipts: string;
  };
  settings: {
    title: string;
    monthSettingsTitle: string;
    selectedMonth: string;
    monthlyFee: string;
    openingBalance: string;
    buildingOpeningBalance: string;
    autoOpenReceipt: string;
    delinquencyStart: string;
    elevatorThreshold: string;
    showAllMonths: string;
    saveSettings: string;
    savedToast: string;
    cloudTitle: string;
    cloudSubtitle: string;
    cloudProject: string;
    cloudConfigured: string;
    cloudLocalOnly: string;
    cloudPathsTitle: string;
    cloudQueueCount: string;
    syncNow: string;
    lastSync: string;
    syncSuccess: string;
    syncQueued: string;
    securityTitle: string;
    languageTitle: string;
    monthOverrideLabel: string;
    monthOverrideHint: string;
    resetOverride: string;
    onlineLabel: string;
    offlineLabel: string;
    offlineBanner: string;
    installApp: string;
    installIOS: string;
    installIOSBody1: string;
    installIOSBody2: string;
    close: string;
  };
  residents: {
    title: string;
    searchPlaceholder: string;
    filterAll: string;
    filterPaid: string;
    filterUnpaid: string;
    filterArrears: string;
    aptLabel: string;
    residentName: string;
    phone: string;
    statusPaid: string;
    statusUnpaid: string;
    statusArrears: string;
    recordPayment: string;
    editResident: string;
    fromMonth: string;
    toMonth: string;
    paymentMethod: string;
    methodCash: string;
    methodBaridimob: string;
    methodTransfer: string;
    noteLabel: string;
    catArrears: string;
    catCurrent: string;
    catAdvance: string;
    totalDue: string;
    monthsCount: string;
    alreadyPaidHint: string;
    showAllMonths: string;
    activeMonthOnly: string;
    emptyFilter: string;
    saveResident: string;
    submitPayment: string;
    paymentSavedMsg: string;
    noMonthsSelected: string;
    paidPeriods: string;
  };
  arrears: {
    title: string;
    subtitle: string;
    thresholdLabel: string;
    startMonthInfo: string;
    beforeStartNotice: string;
    consecutiveLabel: string;
    totalUnpaidLabel: string;
    estimatedDebt: string;
    lastPaidLabel: string;
    neverPaid: string;
    chipAlertTitle: string;
    chipAlertAction: string;
    chipAlertBanner: string;
    allClearTitle: string;
    allClearSubtitle: string;
    sendReminder: string;
    payNow: string;
    monthsSuffix: string;
  };
  receipts: {
    title: string;
    receiptNo: string;
    dateTime: string;
    statusActive: string;
    statusCancelled: string;
    cancelReceipt: string;
    cancelConfirmTitle: string;
    cancelReasonLabel: string;
    confirmCancel: string;
    cancelledNotice: string;
    viewReceipt: string;
    sendWhatsApp: string;
    printPdf: string;
    downloadImage: string;
    copyImage: string;
    copyText: string;
    shareImage: string;
    openResidentChat: string;
    textCopied: string;
    imageCopied: string;
    emptyTitle: string;
    emptySubtitle: string;
    filterAll: string;
    filterActive: string;
    filterCancelled: string;
    periodLabel: string;
    stampLabel: string;
    amountLabel: string;
    officialReceiptTitle: string;
    whatsappPreviewTitle: string;
    noPhoneWarning: string;
  };
  expenses: {
    title: string;
    addExpense: string;
    dateLabel: string;
    categoryLabel: string;
    descriptionLabel: string;
    amountLabel: string;
    beneficiaryLabel: string;
    categories: {
      electricity: string;
      cleaning: string;
      elevator: string;
      plumbing: string;
      security: string;
      other: string;
    };
    saveExpense: string;
    cancelExpense: string;
    emptyTitle: string;
    emptySubtitle: string;
    totalLabel: string;
  };
  statements: {
    title: string;
    monthlyTab: string;
    annualTab: string;
    backupTab: string;
    monthlyStatementTitle: string;
    sequentialNote: string;
    annualTitle: string;
    selectYear: string;
    scopeSingle: string;
    scopeAll: string;
    monthCol: string;
    sendStatementWA: string;
    printStatementPDF: string;
    copyStatementText: string;
    backupTitle: string;
    backupSubtitle: string;
    exportBtn: string;
    copyBackupBtn: string;
    downloadJsonBtn: string;
    restoreTitle: string;
    restorePlaceholder: string;
    restoreBtn: string;
    backupCopied: string;
    restoreSuccess: string;
    restoreError: string;
    syncBackupBtn: string;
  };
  common: {
    save: string;
    cancel: string;
    close: string;
    edit: string;
    confirm: string;
    actions: string;
    total: string;
    month: string;
    building: string;
    apartment: string;
    allBuildings: string;
    print: string;
    search: string;
    noData: string;
    date: string;
    status: string;
  };
}

export const TRANSLATIONS: Record<Lang, Dictionary> = {
  ar: {
    appName: "صندوق العمارة",
    appSubtitle: "حي عدل – ثنية الحد · المصلحة الإدارية لتسيير صندوق العمارة",
    platformTitle: "منصة صناديق العمارات",
    platformSetupTitle: "تهيئة الدخول لأول مرة",
    platformSetupSubtitle: "أنشئ حساب المسؤول لتأمين بيانات العمارات الخمس على هذا الجهاز",
    buildingLabel: "العمارة",
    buildingsTotalRow: "مجموع العمارات",
    username: "اسم المستخدم",
    password: "كلمة السر",
    confirmPassword: "تأكيد كلمة السر",
    rememberOnDevice: "حفظ كلمة السر على الجهاز",
    rememberHint: "يُفعّل الدخول السريع على هذا الجهاز الشخصي فقط",
    signInBtn: "تسجيل الدخول",
    createAccountBtn: "حفظ الحساب والدخول",
    signOutBtn: "تسجيل الخروج",
    changePasswordBtn: "تغيير كلمة السر",
    currentPassword: "كلمة السر الحالية",
    newPassword: "كلمة السر الجديدة",
    passwordChangedMsg: "تم تحديث كلمة السر بنجاح",
    invalidCredentialsMsg: "اسم المستخدم أو كلمة السر غير صحيحة",
    passwordMismatchMsg: "كلمتا السر غير متطابقتين",
    passwordShortMsg: "يجب أن تتكون كلمة السر من 4 أحرف على الأقل",
    usernameRequiredMsg: "يرجى إدخال اسم المستخدم",
    displayName: "اسم المسؤول",
    nav: {
      dashboard: "لوحة العمارات",
      residents: "السكان والمدفوعات",
      arrears: "المتأخرون والمصعد",
      receipts: "الوصولات",
      expenses: "المصاريف",
      statements: "الكشوف والنسخ",
      settings: "الإعدادات",
    },
    metrics: {
      previousBalance: "الرصيد السابق",
      remainingBalance: "المتبقي",
      subscriptions: "اشتراكات الشهر",
      expenses: "المصاريف",
      subscribersRatio: "نسبة المشتركين",
      collectionRate: "نسبة التحصيل",
      expenseRatio: "نسبة المصاريف",
      expectedTotal: "المتوقع الشهري",
      currentCollected: "الشهر الحالي",
      arrearsCollected: "ديون سابقة محصّلة",
      advanceCollected: "تسديد مسبق محصّل",
      netFlow: "صافي الشهر",
      closingBalance: "الرصيد الختامي",
      activeReceipts: "وصولات سارية",
      cancelledReceipts: "وصولات ملغاة",
    },
    settings: {
      title: "إعدادات الشهر والمزامنة",
      monthSettingsTitle: "إعدادات الشهر والاحتساب",
      selectedMonth: "الشهر النشط (YYYY-MM)",
      monthlyFee: "الاشتراك الشهري (دج)",
      openingBalance: "الرصيد الافتتاحي (دج)",
      buildingOpeningBalance: "الرصيد الافتتاحي التأسيسي للعمارة (دج)",
      autoOpenReceipt: "فتح نافذة الوصل تلقائياً عند تسجيل الدفع",
      delinquencyStart: "بداية احتساب التأخر (YYYY-MM)",
      elevatorThreshold: "عدد الأشهر المتتالية لتنبيه المصعد",
      showAllMonths: "عرض كل الأشهر في جدول السكان",
      saveSettings: "حفظ الإعدادات",
      savedToast: "تم حفظ الإعدادات",
      cloudTitle: "الربط السحابي (Firebase Auth / Firestore)",
      cloudSubtitle: "تتم مزامنة كل عمارة وكل شهر في مسار منفصل عبر cloud.js لتفادي تداخل البيانات",
      cloudProject: "معرّف المشروع",
      cloudConfigured: "مهيأ للاتصال السحابي",
      cloudLocalOnly: "وضع محلي نشط (أضف apiKey في config.js للتفعيل السحابي)",
      cloudPathsTitle: "هيكل المسارات المعزولة",
      cloudQueueCount: "عمليات بانتظار المزامنة",
      syncNow: "مزامنة الآن",
      lastSync: "آخر مزامنة",
      syncSuccess: "تمت المزامنة السحابية بنجاح",
      syncQueued: "تم حفظ التحديثات محلياً وستُزامن تلقائياً عند توفر الاتصال ومفتاح Firebase",
      securityTitle: "الأمان وحساب المسؤول",
      languageTitle: "لغة الواجهة",
      monthOverrideLabel: "تخصيص الرصيد السابق لهذا الشهر فقط (اختياري)",
      monthOverrideHint: "اتركه فارغاً ليُحسب تسلسلياً وتلقائياً من الأشهر السابقة",
      resetOverride: "العودة للحساب التسلسلي",
      onlineLabel: "متصل بالإنترنت",
      offlineLabel: "وضع غير متصل",
      offlineBanner: "وضع غير متصل — البيانات محفوظة محلياً وستُزامن عند عودة الإنترنت",
      installApp: "تثبيت التطبيق",
      installIOS: "تثبيت على iPhone",
      installIOSBody1: "1. اضغط على زر المشاركة (Share) في شريط Safari.",
      installIOSBody2: "2. مرر للأسفل واختر «إضافة إلى الشاشة الرئيسية».",
      close: "إغلاق",
    },
    residents: {
      title: "السكان والمدفوعات",
      searchPlaceholder: "ابحث برقم الشقة أو اسم الساكن أو الهاتف...",
      filterAll: "الكل (40)",
      filterPaid: "مسدّد",
      filterUnpaid: "غير مسدّد",
      filterArrears: "متأخر",
      aptLabel: "شقة",
      residentName: "اسم الساكن",
      phone: "رقم الهاتف (واتساب)",
      statusPaid: "مسدّد",
      statusUnpaid: "غير مسدّد",
      statusArrears: "متأخر",
      recordPayment: "تسجيل دفعة",
      editResident: "تعديل بيانات الشقة",
      fromMonth: "من شهر",
      toMonth: "إلى شهر",
      paymentMethod: "طريقة الدفع",
      methodCash: "نقداً",
      methodBaridimob: "بريدي موب",
      methodTransfer: "تحويل بنكي / CCP",
      noteLabel: "ملاحظة (اختياري)",
      catArrears: "ديون سابقة",
      catCurrent: "الشهر الحالي",
      catAdvance: "تسديد مسبق",
      totalDue: "المبلغ الإجمالي",
      monthsCount: "عدد الأشهر",
      alreadyPaidHint: "الأشهر المسددة مسبقاً تُستثنى تلقائياً من الدفعة",
      showAllMonths: "عرض كل الأشهر",
      activeMonthOnly: "الشهر النشط فقط",
      emptyFilter: "لا توجد شقق مطابقة لخيار البحث أو التصفية الحالي.",
      saveResident: "حفظ البيانات",
      submitPayment: "تأكيد وتسجيل الدفعة",
      paymentSavedMsg: "تم تسجيل الدفعة وإصدار الوصل",
      noMonthsSelected: "جميع الأشهر ضمن الفترة المختارة مسددة مسبقاً",
      paidPeriods: "الأشهر المسددة",
    },
    arrears: {
      title: "المتأخرون والمصعد",
      subtitle: "حساب الأشهر المتتالية غير المسددة مع تنبيه إيقاف تزويد شريحة المصعد",
      thresholdLabel: "الحد الأدنى للتنبيه",
      startMonthInfo: "بداية الاحتساب",
      beforeStartNotice:
        "الشهر النشط ({current}) يسبق بداية احتساب التأخر المعتمدة ({start}). يمكنك تعديل تاريخ بداية الاحتساب من الإعدادات أو التبديل إلى شهر {start} وما بعده.",
      consecutiveLabel: "أشهر متتالية غير مسددة",
      totalUnpaidLabel: "إجمالي غير المسدد",
      estimatedDebt: "المبلغ المستحق",
      lastPaidLabel: "آخر شهر مسدد",
      neverPaid: "لا يوجد دفع بعد",
      chipAlertTitle: "تنبيه شريحة المصعد",
      chipAlertAction: "إيقاف تزويد شريحة المصعد حتى التسديد",
      chipAlertBanner: "يجب إيقاف تزويد شريحة المصعد للشقق التي بلغت أو تجاوزت {n} أشهر متتالية غير مسددة حتى التسديد الكامل.",
      allClearTitle: "لا توجد حالات تأخر حرجة",
      allClearSubtitle: "لا توجد شقق تجاوزت الحد المحدد للأشهر المتتالية غير المسددة في الفترة الحالية.",
      sendReminder: "تنبيه واتساب",
      payNow: "تسوية الآن",
      monthsSuffix: "أشهر",
    },
    receipts: {
      title: "سجل الوصولات",
      receiptNo: "رقم الوصل",
      dateTime: "التاريخ والوقت",
      statusActive: "ساري",
      statusCancelled: "ملغى",
      cancelReceipt: "إلغاء الوصل",
      cancelConfirmTitle: "إلغاء الوصل (يُحفظ في السجل)",
      cancelReasonLabel: "سبب الإلغاء",
      confirmCancel: "تأكيد الإلغاء",
      cancelledNotice: "يبقى الوصل الملغى محفوظاً في السجل بحالة «ملغى» ولا يُحتسب في المجاميع المالية.",
      viewReceipt: "عرض الوصل",
      sendWhatsApp: "إرسال واتساب",
      printPdf: "طباعة PDF",
      downloadImage: "تحميل الصورة",
      copyImage: "نسخ الصورة",
      copyText: "نسخ النص",
      shareImage: "مشاركة الصورة",
      openResidentChat: "فتح محادثة صاحب الشقة",
      textCopied: "تم نسخ نص الوصل",
      imageCopied: "تم نسخ صورة الوصل",
      emptyTitle: "لا توجد وصولات مسجلة لهذا الشهر",
      emptySubtitle: "عند تسجيل أي دفعة من صفحة السكان، يُنشأ الوصل تلقائياً بالتاريخ والوقت.",
      filterAll: "الكل",
      filterActive: "السارية",
      filterCancelled: "الملغاة",
      periodLabel: "الفترة المغطاة",
      stampLabel: "ختم وإمضاء المصلحة الإدارية",
      amountLabel: "المبلغ المدفوع",
      officialReceiptTitle: "وصل تسديد اشتراك صندوق العمارة",
      whatsappPreviewTitle: "إرسال الوصل عبر واتساب",
      noPhoneWarning: "لم يُسجَّل رقم هاتف لهذه الشقة بعد — يمكنك نسخ النص أو الصورة أو إضافة الرقم.",
    },
    expenses: {
      title: "سجل المصاريف",
      addExpense: "إضافة مصروف",
      dateLabel: "التاريخ",
      categoryLabel: "البند",
      descriptionLabel: "البيان / الوصف",
      amountLabel: "المبلغ (دج)",
      beneficiaryLabel: "المستفيد / المورد",
      categories: {
        electricity: "كهرباء وإنارة",
        cleaning: "تنظيف وصيانة",
        elevator: "المصعد",
        plumbing: "سباكة ومياه",
        security: "أمن وحراسة",
        other: "مصاريف أخرى",
      },
      saveExpense: "تسجيل المصروف",
      cancelExpense: "إلغاء البند",
      emptyTitle: "لا توجد مصاريف مسجلة لهذا الشهر",
      emptySubtitle: "أضف أول مصروف لتظهر تأثيره تلقائياً في المتبقي وكشف الشهر.",
      totalLabel: "مجموع المصاريف السارية",
    },
    statements: {
      title: "الكشوف والملخصات والنسخ الاحتياطي",
      monthlyTab: "كشف الشهر",
      annualTab: "السنوي",
      backupTab: "النسخة الاحتياطية",
      monthlyStatementTitle: "كشف الشهر المالي",
      sequentialNote: "الرصيد السابق محسوب تسلسلياً وتلقائياً من إقفال الأشهر السابقة.",
      annualTitle: "الملخص السنوي",
      selectYear: "السنة",
      scopeSingle: "العمارة المختارة",
      scopeAll: "مجموع العمارات (1–5)",
      monthCol: "الشهر",
      sendStatementWA: "إرسال الكشف واتساب",
      printStatementPDF: "طباعة الكشف PDF",
      copyStatementText: "نسخ رسالة الكشف",
      backupTitle: "نسخة احتياطية كاملة للحي",
      backupSubtitle: "تصدير واستيراد جميع العمارات الخمس (الإعدادات، السكان، الوصولات، المصاريف) كنص JSON أو مزامنتها سحابياً.",
      exportBtn: "توليد نص النسخة",
      copyBackupBtn: "نسخ النص",
      downloadJsonBtn: "تحميل ملف JSON",
      restoreTitle: "استعادة نسخة احتياطية (لصق النص)",
      restorePlaceholder: "الصق هنا نص النسخة الاحتياطية (JSON)...",
      restoreBtn: "استعادة البيانات",
      backupCopied: "تم نسخ نص النسخة الاحتياطية",
      restoreSuccess: "تمت استعادة النسخة الاحتياطية بنجاح",
      restoreError: "صيغة النسخة الاحتياطية غير صالحة",
      syncBackupBtn: "مزامنة النسخة سحابياً",
    },
    common: {
      save: "حفظ",
      cancel: "إلغاء",
      close: "إغلاق",
      edit: "تعديل",
      confirm: "تأكيد",
      actions: "إجراءات",
      total: "المجموع",
      month: "الشهر",
      building: "العمارة",
      apartment: "الشقة",
      allBuildings: "كل العمارات",
      print: "طباعة",
      search: "بحث",
      noData: "لا توجد بيانات",
      date: "التاريخ",
      status: "الحالة",
    },
  },
  fr: {
    appName: "صندوق العمارة",
    appSubtitle: "Cité AADL – Theniet El Had · Service administratif de gestion de la caisse",
    platformTitle: "Plateforme des Caisses d'Immeubles",
    platformSetupTitle: "Configuration initiale",
    platformSetupSubtitle: "Créez le compte administrateur pour sécuriser les 5 immeubles sur cet appareil",
    buildingLabel: "Immeuble",
    buildingsTotalRow: "Total des immeubles",
    username: "Nom d'utilisateur",
    password: "Mot de passe",
    confirmPassword: "Confirmer le mot de passe",
    rememberOnDevice: "Mémoriser le mot de passe sur cet appareil",
    rememberHint: "Active la connexion rapide sur cet appareil personnel uniquement",
    signInBtn: "Se connecter",
    createAccountBtn: "Créer le compte et entrer",
    signOutBtn: "Déconnexion",
    changePasswordBtn: "Changer le mot de passe",
    currentPassword: "Mot de passe actuel",
    newPassword: "Nouveau mot de passe",
    passwordChangedMsg: "Mot de passe mis à jour avec succès",
    invalidCredentialsMsg: "Nom d'utilisateur ou mot de passe incorrect",
    passwordMismatchMsg: "Les mots de passe ne correspondent pas",
    passwordShortMsg: "Le mot de passe doit contenir au moins 4 caractères",
    usernameRequiredMsg: "Veuillez saisir un nom d'utilisateur",
    displayName: "Nom du responsable",
    nav: {
      dashboard: "Tableau",
      residents: "Résidents",
      arrears: "Retards & Asc.",
      receipts: "Reçus",
      expenses: "Dépenses",
      statements: "Bilans & Sauveg.",
      settings: "Paramètres",
    },
    metrics: {
      previousBalance: "Solde précédent",
      remainingBalance: "Solde restant",
      subscriptions: "Cotisations du mois",
      expenses: "Dépenses",
      subscribersRatio: "Taux d'inscrits",
      collectionRate: "Taux de recouvrement",
      expenseRatio: "Part des dépenses",
      expectedTotal: "Attendu mensuel",
      currentCollected: "Mois en cours",
      arrearsCollected: "Dettes antérieures",
      advanceCollected: "Paiements anticipés",
      netFlow: "Solde net du mois",
      closingBalance: "Solde de clôture",
      activeReceipts: "Reçus valides",
      cancelledReceipts: "Reçus annulés",
    },
    settings: {
      title: "Paramètres mensuels et synchronisation",
      monthSettingsTitle: "Paramètres du mois et calcul",
      selectedMonth: "Mois actif (YYYY-MM)",
      monthlyFee: "Cotisation mensuelle (DA)",
      openingBalance: "Solde d'ouverture (DA)",
      buildingOpeningBalance: "Solde d'ouverture initial de l'immeuble (DA)",
      autoOpenReceipt: "Ouvrir automatiquement le reçu après paiement",
      delinquencyStart: "Début calcul des retards (YYYY-MM)",
      elevatorThreshold: "Mois consécutifs avant alerte ascenseur",
      showAllMonths: "Afficher tous les mois dans la liste",
      saveSettings: "Enregistrer",
      savedToast: "Paramètres enregistrés",
      cloudTitle: "Synchronisation Cloud (Firebase Auth / Firestore)",
      cloudSubtitle: "Chaque immeuble et chaque mois sont isolés via cloud.js pour éviter tout chevauchement",
      cloudProject: "Projet Firebase",
      cloudConfigured: "Prêt pour la synchronisation Cloud",
      cloudLocalOnly: "Mode local actif (ajoutez apiKey dans config.js)",
      cloudPathsTitle: "Arborescence des chemins isolés",
      cloudQueueCount: "Opérations en attente",
      syncNow: "Synchroniser",
      lastSync: "Dernière synchro",
      syncSuccess: "Synchronisation réussie",
      syncQueued: "Enregistré localement ; sera synchronisé au retour du réseau / clé Firebase",
      securityTitle: "Sécurité et compte",
      languageTitle: "Langue de l'interface",
      monthOverrideLabel: "Forcer le solde précédent pour ce mois (optionnel)",
      monthOverrideHint: "Laisser vide pour un calcul séquentiel automatique",
      resetOverride: "Revenir au calcul séquentiel",
      onlineLabel: "En ligne",
      offlineLabel: "Hors ligne",
      offlineBanner: "Mode hors ligne — Données locales sauvegardées, synchro automatique au retour",
      installApp: "Installer l'app",
      installIOS: "Installer sur iPhone",
      installIOSBody1: "1. Touchez le bouton Partager dans Safari.",
      installIOSBody2: "2. Sélectionnez « Sur l'écran d'accueil ».",
      close: "Fermer",
    },
    residents: {
      title: "Résidents et paiements",
      searchPlaceholder: "Rechercher par n° d'appt, nom ou téléphone...",
      filterAll: "Tous (40)",
      filterPaid: "Payé",
      filterUnpaid: "Non payé",
      filterArrears: "En retard",
      aptLabel: "Appt",
      residentName: "Nom du résident",
      phone: "Téléphone (WhatsApp)",
      statusPaid: "Payé",
      statusUnpaid: "Non payé",
      statusArrears: "En retard",
      recordPayment: "Enregistrer paiement",
      editResident: "Modifier l'appartement",
      fromMonth: "Du mois",
      toMonth: "Au mois",
      paymentMethod: "Mode de paiement",
      methodCash: "Espèces",
      methodBaridimob: "BaridiMob",
      methodTransfer: "Virement / CCP",
      noteLabel: "Note (optionnel)",
      catArrears: "Dettes antérieures",
      catCurrent: "Mois en cours",
      catAdvance: "Paiement anticipé",
      totalDue: "Montant total",
      monthsCount: "Nombre de mois",
      alreadyPaidHint: "Les mois déjà réglés sont automatiquement exclus",
      showAllMonths: "Afficher tous les mois",
      activeMonthOnly: "Mois actif seulement",
      emptyFilter: "Aucun appartement ne correspond à ce filtre.",
      saveResident: "Enregistrer",
      submitPayment: "Confirmer le paiement",
      paymentSavedMsg: "Paiement enregistré et reçu généré",
      noMonthsSelected: "Tous les mois de la période sont déjà payés",
      paidPeriods: "Mois payés",
    },
    arrears: {
      title: "Retards et ascenseur",
      subtitle: "Calcul des mois consécutifs impayés avec alerte de suspension de puce d'ascenseur",
      thresholdLabel: "Seuil d'alerte",
      startMonthInfo: "Début du calcul",
      beforeStartNotice:
        "Le mois actif ({current}) précède la date de début des retards ({start}). Modifiez-la dans les paramètres ou passez au mois {start}.",
      consecutiveLabel: "Mois consécutifs impayés",
      totalUnpaidLabel: "Total impayés",
      estimatedDebt: "Montant dû",
      lastPaidLabel: "Dernier mois payé",
      neverPaid: "Aucun paiement",
      chipAlertTitle: "Alerte puce d'ascenseur",
      chipAlertAction: "Suspendre la puce d'ascenseur jusqu'au règlement",
      chipAlertBanner: "Suspendre l'alimentation de la puce d'ascenseur pour tout logement ayant ≥ {n} mois consécutifs impayés.",
      allClearTitle: "Aucun retard critique",
      allClearSubtitle: "Aucun logement n'atteint le seuil de mois consécutifs impayés.",
      sendReminder: "Rappel WhatsApp",
      payNow: "Régler",
      monthsSuffix: "mois",
    },
    receipts: {
      title: "Registre des reçus",
      receiptNo: "N° reçu",
      dateTime: "Date et heure",
      statusActive: "Valide",
      statusCancelled: "Annulé",
      cancelReceipt: "Annuler le reçu",
      cancelConfirmTitle: "Annuler le reçu (conservé dans l'historique)",
      cancelReasonLabel: "Motif d'annulation",
      confirmCancel: "Confirmer l'annulation",
      cancelledNotice: "Les reçus annulés restent visibles avec le statut « Annulé » et sont exclus des totaux.",
      viewReceipt: "Voir",
      sendWhatsApp: "WhatsApp",
      printPdf: "PDF",
      downloadImage: "Télécharger l'image",
      copyImage: "Copier l'image",
      copyText: "Copier le texte",
      shareImage: "Partager l'image",
      openResidentChat: "Ouvrir la discussion du résident",
      textCopied: "Texte du reçu copié",
      imageCopied: "Image du reçu copiée",
      emptyTitle: "Aucun reçu pour ce mois",
      emptySubtitle: "Chaque paiement crée automatiquement un reçu horodaté.",
      filterAll: "Tous",
      filterActive: "Valides",
      filterCancelled: "Annulés",
      periodLabel: "Période couverte",
      stampLabel: "Cachet et signature de l'administration",
      amountLabel: "Montant payé",
      officialReceiptTitle: "Reçu de paiement de cotisation",
      whatsappPreviewTitle: "Envoyer le reçu via WhatsApp",
      noPhoneWarning: "Aucun numéro enregistré pour cet appartement.",
    },
    expenses: {
      title: "Registre des dépenses",
      addExpense: "Ajouter une dépense",
      dateLabel: "Date",
      categoryLabel: "Catégorie",
      descriptionLabel: "Description",
      amountLabel: "Montant (DA)",
      beneficiaryLabel: "Bénéficiaire / Fournisseur",
      categories: {
        electricity: "Électricité & éclairage",
        cleaning: "Nettoyage & entretien",
        elevator: "Ascenseur",
        plumbing: "Plomberie & eau",
        security: "Sécurité",
        other: "Autres",
      },
      saveExpense: "Enregistrer",
      cancelExpense: "Annuler",
      emptyTitle: "Aucune dépense ce mois-ci",
      emptySubtitle: "Ajoutez une dépense pour mettre à jour automatiquement le solde restant.",
      totalLabel: "Total des dépenses actives",
    },
    statements: {
      title: "Bilans, résumés et sauvegardes",
      monthlyTab: "Bilan mensuel",
      annualTab: "Annuel",
      backupTab: "Sauvegarde",
      monthlyStatementTitle: "Bilan financier du mois",
      sequentialNote: "Le solde précédent est calculé séquentiellement depuis les mois antérieurs.",
      annualTitle: "Bilan annuel",
      selectYear: "Année",
      scopeSingle: "Immeuble sélectionné",
      scopeAll: "Tous les immeubles (1–5)",
      monthCol: "Mois",
      sendStatementWA: "Envoyer via WhatsApp",
      printStatementPDF: "Imprimer PDF",
      copyStatementText: "Copier le message",
      backupTitle: "Sauvegarde complète de la cité",
      backupSubtitle: "Exportez ou importez les 5 immeubles en JSON (copier/coller) ou synchronisez vers Firebase.",
      exportBtn: "Générer le texte",
      copyBackupBtn: "Copier",
      downloadJsonBtn: "Télécharger JSON",
      restoreTitle: "Restaurer une sauvegarde (coller le JSON)",
      restorePlaceholder: "Collez ici le texte JSON de sauvegarde...",
      restoreBtn: "Restaurer",
      backupCopied: "Sauvegarde copiée",
      restoreSuccess: "Données restaurées avec succès",
      restoreError: "Format de sauvegarde invalide",
      syncBackupBtn: "Synchro Cloud",
    },
    common: {
      save: "Enregistrer",
      cancel: "Annuler",
      close: "Fermer",
      edit: "Modifier",
      confirm: "Confirmer",
      actions: "Actions",
      total: "Total",
      month: "Mois",
      building: "Immeuble",
      apartment: "Appt",
      allBuildings: "Tous les immeubles",
      print: "Imprimer",
      search: "Rechercher",
      noData: "Aucune donnée",
      date: "Date",
      status: "Statut",
    },
  },
  en: {
    appName: "صندوق العمارة",
    appSubtitle: "AADL Housing – Theniet El Had · Administrative Building Fund Office",
    platformTitle: "Building Funds Platform",
    platformSetupTitle: "Initial Access Setup",
    platformSetupSubtitle: "Create your administrator account to protect all 5 buildings on this device",
    buildingLabel: "Building",
    buildingsTotalRow: "All buildings total",
    username: "Username",
    password: "Password",
    confirmPassword: "Confirm password",
    rememberOnDevice: "Remember password on this device",
    rememberHint: "Enables quick sign-in on this personal device only",
    signInBtn: "Sign in",
    createAccountBtn: "Create account & enter",
    signOutBtn: "Sign out",
    changePasswordBtn: "Change password",
    currentPassword: "Current password",
    newPassword: "New password",
    passwordChangedMsg: "Password updated successfully",
    invalidCredentialsMsg: "Invalid username or password",
    passwordMismatchMsg: "Passwords do not match",
    passwordShortMsg: "Password must be at least 4 characters",
    usernameRequiredMsg: "Please enter a username",
    displayName: "Admin name",
    nav: {
      dashboard: "Dashboard",
      residents: "Residents",
      arrears: "Arrears & Lift",
      receipts: "Receipts",
      expenses: "Expenses",
      statements: "Statements",
      settings: "Settings",
    },
    metrics: {
      previousBalance: "Previous balance",
      remainingBalance: "Remaining",
      subscriptions: "Monthly dues",
      expenses: "Expenses",
      subscribersRatio: "Subscribers ratio",
      collectionRate: "Collection rate",
      expenseRatio: "Expense ratio",
      expectedTotal: "Expected monthly",
      currentCollected: "Current month",
      arrearsCollected: "Previous arrears",
      advanceCollected: "Advance payments",
      netFlow: "Monthly net",
      closingBalance: "Closing balance",
      activeReceipts: "Active receipts",
      cancelledReceipts: "Cancelled receipts",
    },
    settings: {
      title: "Month settings & sync",
      monthSettingsTitle: "Month & Calculation Settings",
      selectedMonth: "Active month (YYYY-MM)",
      monthlyFee: "Monthly fee (DA)",
      openingBalance: "Opening balance (DA)",
      buildingOpeningBalance: "Building base opening balance (DA)",
      autoOpenReceipt: "Auto-open receipt modal after recording payment",
      delinquencyStart: "Arrears start month (YYYY-MM)",
      elevatorThreshold: "Consecutive months for elevator alert",
      showAllMonths: "Show all months in residents table",
      saveSettings: "Save settings",
      savedToast: "Settings saved",
      cloudTitle: "Cloud Sync (Firebase Auth / Firestore)",
      cloudSubtitle: "Each building and month syncs to an isolated Firestore path via cloud.js",
      cloudProject: "Project ID",
      cloudConfigured: "Ready for Cloud Sync",
      cloudLocalOnly: "Local mode active (add apiKey in config.js for Cloud Sync)",
      cloudPathsTitle: "Isolated Firestore Paths",
      cloudQueueCount: "Pending sync items",
      syncNow: "Sync now",
      lastSync: "Last sync",
      syncSuccess: "Cloud sync completed",
      syncQueued: "Saved locally; will sync automatically when online with Firebase key",
      securityTitle: "Security & Account",
      languageTitle: "Interface language",
      monthOverrideLabel: "Override previous balance for this month only (optional)",
      monthOverrideHint: "Leave empty to calculate sequentially from prior months",
      resetOverride: "Use sequential balance",
      onlineLabel: "Online",
      offlineLabel: "Offline",
      offlineBanner: "Offline mode — Data saved locally and will sync when back online",
      installApp: "Install app",
      installIOS: "Install on iPhone",
      installIOSBody1: "1. Tap the Share button in Safari.",
      installIOSBody2: "2. Scroll and tap Add to Home Screen.",
      close: "Close",
    },
    residents: {
      title: "Residents & Payments",
      searchPlaceholder: "Search by apartment, resident name or phone...",
      filterAll: "All (40)",
      filterPaid: "Paid",
      filterUnpaid: "Unpaid",
      filterArrears: "Overdue",
      aptLabel: "Apt",
      residentName: "Resident name",
      phone: "Phone (WhatsApp)",
      statusPaid: "Paid",
      statusUnpaid: "Unpaid",
      statusArrears: "Overdue",
      recordPayment: "Record payment",
      editResident: "Edit apartment",
      fromMonth: "From month",
      toMonth: "To month",
      paymentMethod: "Payment method",
      methodCash: "Cash",
      methodBaridimob: "BaridiMob",
      methodTransfer: "Bank / CCP transfer",
      noteLabel: "Note (optional)",
      catArrears: "Previous arrears",
      catCurrent: "Current month",
      catAdvance: "Advance payment",
      totalDue: "Total amount",
      monthsCount: "Months",
      alreadyPaidHint: "Already-paid months are automatically excluded",
      showAllMonths: "Show all months",
      activeMonthOnly: "Active month only",
      emptyFilter: "No apartments match the current filter.",
      saveResident: "Save",
      submitPayment: "Confirm payment",
      paymentSavedMsg: "Payment recorded and receipt issued",
      noMonthsSelected: "All months in the selected range are already paid",
      paidPeriods: "Paid months",
    },
    arrears: {
      title: "Arrears & Elevator Alerts",
      subtitle: "Consecutive unpaid months tracker with elevator chip suspension alert",
      thresholdLabel: "Alert threshold",
      startMonthInfo: "Tracking starts",
      beforeStartNotice:
        "Active month ({current}) is before the arrears start month ({start}). Update it in Settings or switch to {start}.",
      consecutiveLabel: "Consecutive unpaid",
      totalUnpaidLabel: "Total unpaid",
      estimatedDebt: "Estimated debt",
      lastPaidLabel: "Last paid month",
      neverPaid: "No payment yet",
      chipAlertTitle: "Elevator Chip Alert",
      chipAlertAction: "Suspend elevator chip until settled",
      chipAlertBanner: "Suspend elevator chip provisioning for apartments with ≥ {n} consecutive unpaid months until settled.",
      allClearTitle: "No critical arrears",
      allClearSubtitle: "No apartments have reached the consecutive unpaid months threshold.",
      sendReminder: "WhatsApp alert",
      payNow: "Settle now",
      monthsSuffix: "months",
    },
    receipts: {
      title: "Receipts Log",
      receiptNo: "Receipt #",
      dateTime: "Date & time",
      statusActive: "Active",
      statusCancelled: "Cancelled",
      cancelReceipt: "Cancel receipt",
      cancelConfirmTitle: "Cancel receipt (kept in history)",
      cancelReasonLabel: "Cancellation reason",
      confirmCancel: "Confirm cancellation",
      cancelledNotice: "Cancelled receipts remain in the log with Cancelled status and are excluded from totals.",
      viewReceipt: "View",
      sendWhatsApp: "WhatsApp",
      printPdf: "PDF",
      downloadImage: "Download image",
      copyImage: "Copy image",
      copyText: "Copy text",
      shareImage: "Share image",
      openResidentChat: "Open resident chat",
      textCopied: "Receipt text copied",
      imageCopied: "Receipt image copied",
      emptyTitle: "No receipts recorded for this month",
      emptySubtitle: "Recording a payment automatically creates a timestamped receipt.",
      filterAll: "All",
      filterActive: "Active",
      filterCancelled: "Cancelled",
      periodLabel: "Covered period",
      stampLabel: "Administrative office stamp & signature",
      amountLabel: "Amount paid",
      officialReceiptTitle: "Building Fund Payment Receipt",
      whatsappPreviewTitle: "Send receipt via WhatsApp",
      noPhoneWarning: "No phone number recorded for this apartment yet.",
    },
    expenses: {
      title: "Expenses Log",
      addExpense: "Add expense",
      dateLabel: "Date",
      categoryLabel: "Category",
      descriptionLabel: "Description",
      amountLabel: "Amount (DA)",
      beneficiaryLabel: "Beneficiary / Vendor",
      categories: {
        electricity: "Electricity & lighting",
        cleaning: "Cleaning & maintenance",
        elevator: "Elevator",
        plumbing: "Plumbing & water",
        security: "Security",
        other: "Other",
      },
      saveExpense: "Save expense",
      cancelExpense: "Cancel entry",
      emptyTitle: "No expenses recorded for this month",
      emptySubtitle: "Add an expense to automatically reflect it in the remaining balance.",
      totalLabel: "Total active expenses",
    },
    statements: {
      title: "Statements & Backups",
      monthlyTab: "Monthly statement",
      annualTab: "Annual",
      backupTab: "Backup",
      monthlyStatementTitle: "Monthly Financial Statement",
      sequentialNote: "Previous balance is calculated sequentially from prior months.",
      annualTitle: "Annual Summary",
      selectYear: "Year",
      scopeSingle: "Selected building",
      scopeAll: "All buildings (1–5)",
      monthCol: "Month",
      sendStatementWA: "Send via WhatsApp",
      printStatementPDF: "Print PDF",
      copyStatementText: "Copy message",
      backupTitle: "Full neighborhood backup",
      backupSubtitle: "Export or import all 5 buildings as copy/paste JSON or sync to Firebase.",
      exportBtn: "Generate backup text",
      copyBackupBtn: "Copy text",
      downloadJsonBtn: "Download JSON",
      restoreTitle: "Restore backup (paste JSON)",
      restorePlaceholder: "Paste JSON backup text here...",
      restoreBtn: "Restore data",
      backupCopied: "Backup text copied",
      restoreSuccess: "Backup restored successfully",
      restoreError: "Invalid backup format",
      syncBackupBtn: "Sync to cloud",
    },
    common: {
      save: "Save",
      cancel: "Cancel",
      close: "Close",
      edit: "Edit",
      confirm: "Confirm",
      actions: "Actions",
      total: "Total",
      month: "Month",
      building: "Building",
      apartment: "Apt",
      allBuildings: "All buildings",
      print: "Print",
      search: "Search",
      noData: "No data",
      date: "Date",
      status: "Status",
    },
  },
};
