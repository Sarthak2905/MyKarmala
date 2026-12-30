/**
 * Everyday words people type in English letters (English words, or Marathi written in English letters)
 * and the Marathi words the listings are really written with. Search uses it so "tractor", "ghar" or "dukan" find the Marathi listings.
 * Add a line here to teach the search a new word. Keys are lower case; values are the Marathi spellings to also look for.
 */
export const SEARCH_WORDS: Record<string, readonly string[]> = {
  // vehicles
  tractor: ["ट्रॅक्टर", "ट्रक्टर"], trector: ["ट्रॅक्टर"], bike: ["बाईक", "दुचाकी"], motorcycle: ["मोटारसायकल", "दुचाकी"], scooter: ["स्कूटर", "स्कुटी"], activa: ["अॅक्टिव्हा", "ऍक्टिव्हा"],
  car: ["कार", "चारचाकी"], jeep: ["जीप"], truck: ["ट्रक"], tempo: ["टेम्पो"], rickshaw: ["रिक्षा"], auto: ["ऑटो", "रिक्षा"], bus: ["बस"], cycle: ["सायकल"], bicycle: ["सायकल"], gadi: ["गाडी"], gaadi: ["गाडी"], vehicle: ["वाहन", "गाडी"],
  // property
  house: ["घर", "बंगला"], home: ["घर"], ghar: ["घर"], flat: ["फ्लॅट"], room: ["खोली", "रूम"], kholi: ["खोली"], rent: ["भाडे", "भाड्याने", "भाडेतत्त्वावर"], rental: ["भाडे", "भाड्याने"], bhade: ["भाडे", "भाड्याने"], bhadyane: ["भाड्याने", "भाडे"],
  plot: ["प्लॉट", "भूखंड"], land: ["जमीन", "जागा"], jamin: ["जमीन"], jaga: ["जागा"], shop: ["दुकान", "गाळा"], dukan: ["दुकान"], gala: ["गाळा"], godown: ["गोदाम"], bungalow: ["बंगला"], sale: ["विक्री", "विकणे"], sell: ["विक्री", "विकणे"], buy: ["खरेदी", "विकत"], vikri: ["विक्री"], kharedi: ["खरेदी"],
  // farm
  farm: ["शेत", "शेती"], field: ["शेत"], shet: ["शेत"], sheti: ["शेती"], agriculture: ["शेती", "कृषी"], krushi: ["कृषी"], well: ["विहीर"], vihir: ["विहीर"], borewell: ["बोअरवेल", "बोअर"], pump: ["पंप"], motor: ["मोटर"], pipe: ["पाईप"], drip: ["ठिबक"], sprinkler: ["तुषार", "स्प्रिंकलर"],
  cow: ["गाय"], gai: ["गाय"], buffalo: ["म्हैस"], mhais: ["म्हैस"], bull: ["बैल"], bail: ["बैल"], ox: ["बैल"], goat: ["शेळी", "बकरी"], sheli: ["शेळी"], sheep: ["मेंढी"], horse: ["घोडा"], dog: ["कुत्रा"], hen: ["कोंबडी"], chicken: ["कोंबडी"], kombdi: ["कोंबडी"], animal: ["जनावर", "जनावरे"], janavar: ["जनावर", "जनावरे"],
  seed: ["बियाणे"], seeds: ["बियाणे"], biyane: ["बियाणे"], fertilizer: ["खत"], khat: ["खत"], sugarcane: ["ऊस"], us: ["ऊस"], onion: ["कांदा"], kanda: ["कांदा"], pomegranate: ["डाळिंब"], dalimb: ["डाळिंब"], banana: ["केळी"], keli: ["केळी"], grapes: ["द्राक्ष", "द्राक्षे"], jowar: ["ज्वारी"], wheat: ["गहू"], gahu: ["गहू"], cotton: ["कापूस"], kapus: ["कापूस"], soybean: ["सोयाबीन"], milk: ["दूध"], dudh: ["दूध"],
  // shops and services
  electrician: ["इलेक्ट्रिशियन", "वीजतंत्री"], plumber: ["प्लंबर", "नळकारागीर"], carpenter: ["सुतार"], sutar: ["सुतार"], painter: ["रंगारी", "पेंटर"], mechanic: ["मेकॅनिक", "मिस्त्री"], mistri: ["मिस्त्री"], mason: ["गवंडी"], gawandi: ["गवंडी"], tailor: ["टेलर", "शिंपी"], shimpi: ["शिंपी"], barber: ["न्हावी", "सलून"], salon: ["सलून"], parlour: ["पार्लर", "ब्युटी पार्लर"], parlor: ["पार्लर"],
  tutor: ["शिकवणी", "ट्युशन"], tuition: ["शिकवणी", "ट्युशन"], class: ["क्लास", "वर्ग"], classes: ["क्लास", "क्लासेस"], school: ["शाळा"], shala: ["शाळा"], college: ["महाविद्यालय", "कॉलेज"], computer: ["कॉम्प्युटर", "संगणक"], mobile: ["मोबाईल"], repair: ["दुरुस्ती"], durusti: ["दुरुस्ती"], service: ["सेवा", "सर्व्हिस"], seva: ["सेवा"],
  photographer: ["फोटोग्राफर", "फोटो"], photo: ["फोटो"], studio: ["स्टुडिओ"], xerox: ["झेरॉक्स"], zerox: ["झेरॉक्स"], printing: ["प्रिंटिंग", "छपाई"], flex: ["फ्लेक्स"], banner: ["बॅनर"], tent: ["मंडप"], mandap: ["मंडप"], catering: ["केटरिंग"], decoration: ["डेकोरेशन", "सजावट"], dj: ["डीजे"], sound: ["साउंड"],
  hotel: ["हॉटेल"], restaurant: ["हॉटेल", "रेस्टॉरंट"], dhaba: ["ढाबा"], mess: ["खानावळ", "मेस"], khanaval: ["खानावळ"], bakery: ["बेकरी"], sweet: ["मिठाई", "स्वीट"], sweets: ["मिठाई", "स्वीट"], medical: ["मेडिकल"], kirana: ["किराणा"], grocery: ["किराणा"], general: ["जनरल"], store: ["स्टोअर", "दुकान"], stores: ["स्टोअर्स", "दुकान"], cloth: ["कापड"], clothes: ["कापड", "कपडे"], kapad: ["कापड"], garment: ["कापड", "गारमेंट"], jewellery: ["ज्वेलर्स", "सराफ"], jewelers: ["ज्वेलर्स", "सराफ"], saraf: ["सराफ"], gold: ["सोने", "सोन्याचे"], sone: ["सोने"], silver: ["चांदी"], chandi: ["चांदी"],
  furniture: ["फर्निचर"], hardware: ["हार्डवेअर"], paint: ["रंग", "पेंट"], cement: ["सिमेंट"], steel: ["स्टील"], bricks: ["वीट", "विटा"], sand: ["वाळू"], water: ["पाणी"], tanker: ["टँकर"], gas: ["गॅस"], petrol: ["पेट्रोल"], pump_: ["पंप"], bank: ["बँक"], atm: ["एटीएम"], insurance: ["विमा", "इन्शुरन्स"], loan: ["कर्ज", "लोन"], job: ["नोकरी"], jobs: ["नोकरी"], naukri: ["नोकरी"], work: ["काम"], labour: ["मजूर", "कामगार"], labor: ["मजूर"], driver: ["ड्रायव्हर", "चालक"],
  // health
  doctor: ["डॉक्टर", "डॉ."], dr: ["डॉक्टर", "डॉ."], hospital: ["रुग्णालय", "हॉस्पिटल", "दवाखाना"], dawakhana: ["दवाखाना"], clinic: ["क्लिनिक", "दवाखाना"], pharmacy: ["मेडिकल", "औषध"], medicine: ["औषध", "औषधे"], ambulance: ["रुग्णवाहिका", "अॅम्ब्युलन्स"], lab: ["लॅब", "प्रयोगशाळा"], pathology: ["पॅथॉलॉजी"], blood: ["रक्त", "ब्लड"], dentist: ["दंत", "डेंटल"], dental: ["दंत", "डेंटल"], eye: ["नेत्र", "डोळे"], child: ["बाल", "लहान मुलांचे"], children: ["बाल", "लहान मुलांचे"], skin: ["त्वचा"], bone: ["हाडांचे", "अस्थिरोग"], heart: ["हृदय", "हृदयरोग"], gynecologist: ["स्त्रीरोग"], physiotherapy: ["फिजिओथेरपी"], ayurved: ["आयुर्वेद"], ayurvedic: ["आयुर्वेदिक"], veterinary: ["पशुवैद्यकीय", "पशुवैद्य"], vet: ["पशुवैद्य"], sonography: ["सोनोग्राफी"], xray: ["एक्स-रे", "क्ष-किरण"],
  // official / contacts
  police: ["पोलीस"], fire: ["अग्निशमन"], tahsil: ["तहसील"], tehsil: ["तहसील"], tahsildar: ["तहसीलदार"], office: ["कार्यालय", "ऑफिस"], gram: ["ग्राम"], panchayat: ["पंचायत", "ग्रामपंचायत"], grampanchayat: ["ग्रामपंचायत"], post: ["टपाल", "पोस्ट"], electricity: ["वीज", "महावितरण"], light: ["वीज", "लाईट"], mseb: ["महावितरण"], msedcl: ["महावितरण"], bus_stand: ["बस स्थानक", "बसस्थानक"], stand: ["स्थानक", "स्टँड"], temple: ["मंदिर"], mandir: ["मंदिर"], mosque: ["मशीद"], church: ["चर्च"],
  news: ["बातमी", "बातम्या", "न्यूज"], batmi: ["बातमी", "बातम्या"], batmya: ["बातम्या"], story: ["बातमी"], rate: ["भाव", "दर"], bhav: ["भाव"], price: ["किंमत", "भाव"], free: ["मोफत"], new: ["नवीन"], old: ["जुने", "जुनी", "जुना"], used: ["वापरलेले", "जुने", "जुनी", "जुना"], second: ["सेकंड", "जुनी"],
  // places
  karmala: ["करमाळा", "करमाळ्या"], karmalyat: ["करमाळ्यात"], jeur: ["जेऊर"], solapur: ["सोलापूर"], pune: ["पुणे"], mumbai: ["मुंबई"], baramati: ["बारामती"], bhigwan: ["भिगवण"], kem: ["केम"], kurduwadi: ["कुर्डुवाडी"], pandharpur: ["पंढरपूर"], tembhurni: ["टेंभुर्णी"], jategaon: ["जातेगाव"], kamone: ["कामोणे"], kondhej: ["कोंढेज"], vangi: ["वांगी"], rajuri: ["राजुरी"], pothare: ["पोथरे"], kandar: ["कंदर"], kavitgaon: ["कविटगाव"], savadi: ["सावडी"], kogaon: ["कोगाव"],
};

const clean = (s: string) => s.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");

/** Marathi word -> the English keys that lead to it, so typing Marathi also finds listings written in English letters. */
const REVERSE = new Map<string, string[]>();
for (const [en, mr] of Object.entries(SEARCH_WORDS)) {
  const key = en.replace(/_$/, "");
  for (const m of mr) REVERSE.set(m, [...(REVERSE.get(m) ?? []), key]);
}

/** Other spellings to search for when someone types `word` (English letters -> Marathi, Marathi -> English letters). Never includes `word` itself. */
export function alternativesFor(word: string): string[] {
  const lower = word.toLocaleLowerCase();
  const key = clean(word);
  const found = new Set<string>();
  const direct = SEARCH_WORDS[lower] ?? SEARCH_WORDS[key] ?? (key.endsWith("s") ? SEARCH_WORDS[key.slice(0, -1)] : undefined);
  for (const m of direct ?? []) found.add(m);
  for (const en of REVERSE.get(word) ?? []) found.add(en);
  found.delete(word);
  return [...found];
}