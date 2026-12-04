/**
 * Search terms for scripts/import_place_photos.ts, in English and Arabic.
 * The most specific terms come first; the script stops once a place has enough photos.
 * Places not listed here are searched by their name and region.
 */
export const PLACE_PHOTO_TERMS: Record<string, { en: string[]; ar: string[] }> = {
  p2: { en: ['Raouche Pigeon Rocks Beirut', 'Pigeon Rocks Raouche'], ar: ['صخرة الروشة', 'الروشة بيروت'] },
  p3: { en: ['Saint Nicholas Stairs Gemmayzeh', 'Gemmayzeh stairs Beirut'], ar: ['درج مار نقولا الجميزة'] },
  p4: { en: ['Byblos old port', 'Byblos harbour Lebanon'], ar: ['ميناء جبيل القديم', 'مرفأ جبيل'] },
  p6: { en: ['Rashaya Citadel of Independence', 'Rashaya old souk', 'Rashaya al Wadi'], ar: ['قلعة راشيا', 'قلعة الاستقلال راشيا', 'سوق راشيا القديم'] },
  p7: { en: ['Bekaa valley vineyard', 'Kefraya vineyard Lebanon'], ar: ['كروم البقاع', 'كروم كفريا'] },
  p8: { en: ['Baalbek Temple of Bacchus', 'Baalbek temple of Jupiter columns'], ar: ['قلعة بعلبك', 'معبد باخوس بعلبك'] },
  p10: { en: ['Sidon Sea Castle', 'Saida sea castle Lebanon'], ar: ['قلعة صيدا البحرية'] },
  p11: { en: ['Barouk cedars Chouf', 'Shouf Biosphere Reserve cedars'], ar: ['أرز الباروك', 'محمية أرز الشوف'] },
  p12: { en: ['Tyre beach Lebanon', 'Tyre coast Sour'], ar: ['شاطئ صور'] },
  'v-douma': { en: ['Douma Lebanon village', 'Douma Batroun old souk'], ar: ['دوما البترون', 'سوق دوما'] },
  'v-bkassine': { en: ['Bkassine pine forest', 'Bkassine Jezzine'], ar: ['غابة بكاسين', 'صنوبر بكاسين'] },
  'v-ehden': { en: ['Ehden Lebanon', 'Horsh Ehden nature reserve', 'Ehden midan square'], ar: ['إهدن', 'محمية حرش إهدن', 'ميدان إهدن'] },
  'v-qadisha': { en: ['Qadisha Valley', 'Kadisha valley monastery'], ar: ['وادي قاديشا', 'الوادي المقدس'] },
  'v-bcharre': { en: ['Bsharri Lebanon', 'Cedars of God Bsharri', 'Bcharre town'], ar: ['بشري', 'أرز الرب بشري'] },
  'v-deirqamar': { en: ['Deir el Qamar', 'Deir al-Qamar square Fakhreddine mosque'], ar: ['دير القمر', 'ساحة دير القمر'] },
  'v-beiteddine': { en: ['Beiteddine Palace', 'Beit ed-Dine palace courtyard'], ar: ['قصر بيت الدين'] },
  'v-jezzine': { en: ['Jezzine waterfall', 'Jezzine Lebanon'], ar: ['شلال جزين', 'جزين'] },
  'v-anjar': { en: ['Anjar Umayyad ruins', 'Anjar Lebanon archaeological site'], ar: ['آثار عنجر', 'عنجر'] },
  'v-hasroun': { en: ['Hasroun Lebanon', 'Hasroun village Qadisha'], ar: ['حصرون'] },
  'v-laqlouq': { en: ['Laqlouq Lebanon', 'Lassa Laqlouq plateau'], ar: ['اللقلوق'] },
  'v-faqra': { en: ['Faqra Roman temple', 'Faqra ruins Kfardebian', 'Kfardebian natural bridge'], ar: ['آثار فقرا', 'جسر الحجر كفردبيان'] },
  'v-tannourine': { en: ['Tannourine cedar forest', 'Baatara gorge waterfall', 'Tannourine Lebanon'], ar: ['أرز تنورين', 'محمية أرز تنورين', 'هوة بلعة'] },
  'v-kfardebian': { en: ['Kfardebian Lebanon', 'Mzaar Kfardebian mountains'], ar: ['كفردبيان', 'جبال كفردبيان'] },
  'v-saidasouk': { en: ['Sidon old souk', 'Saida old city souk', 'Khan el Franj Sidon'], ar: ['سوق صيدا القديم', 'خان الافرنج صيدا'] },
  'v-hammana': { en: ['Hammana Lebanon', 'Hammana valley'], ar: ['حمانا', 'وادي حمانا'] },
  'v-aley': { en: ['Aley Lebanon', 'Aley old souk'], ar: ['عاليه', 'سوق عاليه'] },
};
