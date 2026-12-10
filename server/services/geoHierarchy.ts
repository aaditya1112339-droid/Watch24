import type {
  AdminRegionNode,
  CountryGeoHierarchy,
  CountryProfile,
  LocalityNode,
  NewsScope,
} from '../../src/types/watch24.js';

export const SOUTH_ASIA_COUNTRY_CODES = ['NP', 'IN', 'BD', 'PK', 'LK', 'BT', 'MV', 'AF'] as const;

export const GEO_HIERARCHIES: Record<string, CountryGeoHierarchy> = {
  NP: {
    countryCode: 'NP',
    countryName: 'Nepal',
    adminLevelLabel: 'Province',
    regions: [
      {
        id: 'np-koshi',
        countryCode: 'NP',
        name: 'Koshi Province',
        adminType: 'Province',
        nativeNames: ['कोशी प्रदेश', 'Koshi'],
        aliases: ['koshi', 'province 1', 'purwanchal'],
        capitalCity: 'Biratnagar',
        lat: 26.4525,
        lng: 87.2718,
        localities: [
          { id: 'np-biratnagar', name: 'Biratnagar', nativeNames: ['विराटनगर'], district: 'Morang', municipalityType: 'metropolitan', lat: 26.4525, lng: 87.2718, population: 243927 },
          { id: 'np-dharan', name: 'Dharan', nativeNames: ['धरान'], district: 'Sunsari', municipalityType: 'sub_metropolitan', lat: 26.812, lng: 87.2836, population: 166531 },
          { id: 'np-itahari', name: 'Itahari', nativeNames: ['इटहरी'], district: 'Sunsari', municipalityType: 'sub_metropolitan', lat: 26.6646, lng: 87.2718, population: 197241 },
          { id: 'np-birtamod', name: 'Birtamod', nativeNames: ['बिर्तामोड'], aliases: ['jhapa'], district: 'Jhapa', municipalityType: 'municipality', lat: 26.6436, lng: 87.9891, population: 116192 },
          { id: 'np-damak', name: 'Damak', nativeNames: ['दमक'], district: 'Jhapa', municipalityType: 'municipality', lat: 26.6708, lng: 87.6946 },
          { id: 'np-ilam', name: 'Ilam', nativeNames: ['इलाम'], district: 'Ilam', municipalityType: 'municipality', lat: 26.9117, lng: 87.9261 },
        ],
      },
      {
        id: 'np-madhesh',
        countryCode: 'NP',
        name: 'Madhesh Province',
        adminType: 'Province',
        nativeNames: ['मधेश प्रदेश', 'Madhesh'],
        aliases: ['madhesh', 'madesh', 'province 2', 'mithila'],
        capitalCity: 'Janakpur',
        lat: 26.7271,
        lng: 85.9407,
        localities: [
          { id: 'np-janakpur', name: 'Janakpur', nativeNames: ['जनकपुर', 'जनकपुरधाम'], aliases: ['janakpurdham'], district: 'Dhanusha', municipalityType: 'sub_metropolitan', lat: 26.7271, lng: 85.9407, population: 194556 },
          { id: 'np-birgunj', name: 'Birgunj', nativeNames: ['वीरगञ्ज', 'बिरगंज'], aliases: ['parsa'], district: 'Parsa', municipalityType: 'metropolitan', lat: 27.0104, lng: 84.877, population: 272382 },
          { id: 'np-kalaiya', name: 'Kalaiya', nativeNames: ['कलैया'], aliases: ['bara'], district: 'Bara', municipalityType: 'sub_metropolitan', lat: 27.032, lng: 85.0044, population: 136222 },
          { id: 'np-lahan', name: 'Lahan', nativeNames: ['लहान'], aliases: ['siraha'], district: 'Siraha', municipalityType: 'municipality', lat: 26.7196, lng: 86.4951, population: 102031 },
          { id: 'np-rajbiraj', name: 'Rajbiraj', nativeNames: ['राजविराज'], district: 'Saptari', municipalityType: 'municipality', lat: 26.5403, lng: 86.7453 },
        ],
      },
      {
        id: 'np-bagmati',
        countryCode: 'NP',
        name: 'Bagmati Province',
        adminType: 'Province',
        nativeNames: ['बागमती प्रदेश', 'Bagmati'],
        aliases: ['bagmati', 'province 3', 'kathmandu valley'],
        capitalCity: 'Hetauda',
        lat: 27.7172,
        lng: 85.324,
        localities: [
          { id: 'np-kathmandu', name: 'Kathmandu', nativeNames: ['काठमाण्डौ', 'काठमाडौं'], aliases: ['ktm'], district: 'Kathmandu', municipalityType: 'metropolitan', lat: 27.7172, lng: 85.324, population: 862400 },
          { id: 'np-lalitpur', name: 'Lalitpur', nativeNames: ['ललितपुर', 'पाटन'], aliases: ['patan'], district: 'Lalitpur', municipalityType: 'metropolitan', lat: 27.6644, lng: 85.3188, population: 294098 },
          { id: 'np-bhaktapur', name: 'Bhaktapur', nativeNames: ['भक्तपुर'], aliases: ['bhadgaon'], district: 'Bhaktapur', municipalityType: 'municipality', lat: 27.671, lng: 85.4298, population: 79136 },
          { id: 'np-hetauda', name: 'Hetauda', nativeNames: ['हेटौंडा'], aliases: ['makwanpur'], district: 'Makwanpur', municipalityType: 'sub_metropolitan', lat: 27.4291, lng: 85.0322, population: 193576 },
          { id: 'np-bharatpur', name: 'Bharatpur', nativeNames: ['भरतपुर'], aliases: ['chitwan'], district: 'Chitwan', municipalityType: 'metropolitan', lat: 27.6833, lng: 84.4333, population: 369268 },
          { id: 'np-banepa', name: 'Banepa', nativeNames: ['बनेपा'], district: 'Kavrepalanchok', municipalityType: 'municipality', lat: 27.6326, lng: 85.5214 },
        ],
      },
      {
        id: 'np-gandaki',
        countryCode: 'NP',
        name: 'Gandaki Province',
        adminType: 'Province',
        nativeNames: ['गण्डकी प्रदेश', 'Gandaki'],
        aliases: ['gandaki', 'province 4'],
        capitalCity: 'Pokhara',
        lat: 28.2096,
        lng: 83.9856,
        localities: [
          { id: 'np-pokhara', name: 'Pokhara', nativeNames: ['पोखरा'], aliases: ['kaski'], district: 'Kaski', municipalityType: 'metropolitan', lat: 28.2096, lng: 83.9856, population: 513504 },
          { id: 'np-baglung', name: 'Baglung', nativeNames: ['बागलुङ'], district: 'Baglung', municipalityType: 'municipality', lat: 28.2689, lng: 83.5914, population: 56102 },
          { id: 'np-gorkha', name: 'Gorkha', nativeNames: ['गोरखा'], district: 'Gorkha', municipalityType: 'municipality', lat: 28.0022, lng: 84.6333, population: 52468 },
          { id: 'np-damauli', name: 'Damauli', nativeNames: ['दमौली'], aliases: ['byas', 'vyas', 'tanahun'], district: 'Tanahun', municipalityType: 'municipality', lat: 27.9772, lng: 84.2654 },
          { id: 'np-waling', name: 'Waling', nativeNames: ['वालिङ'], district: 'Syangja', municipalityType: 'municipality', lat: 27.9833, lng: 83.7667 },
        ],
      },
      {
        id: 'np-lumbini',
        countryCode: 'NP',
        name: 'Lumbini Province',
        adminType: 'Province',
        nativeNames: ['लुम्बिनी प्रदेश', 'Lumbini'],
        aliases: ['lumbini', 'province 5'],
        capitalCity: 'Deukhuri',
        lat: 27.7,
        lng: 83.45,
        localities: [
          { id: 'np-butwal', name: 'Butwal', nativeNames: ['बुटवल'], aliases: ['rupandehi'], district: 'Rupandehi', municipalityType: 'sub_metropolitan', lat: 27.7006, lng: 83.4484, population: 194335 },
          { id: 'np-bhairahawa', name: 'Bhairahawa', nativeNames: ['भैरहवा', 'सिद्धार्थनगर'], aliases: ['siddharthanagar'], district: 'Rupandehi', municipalityType: 'municipality', lat: 27.5065, lng: 83.454, population: 74436 },
          { id: 'np-nepalgunj', name: 'Nepalgunj', nativeNames: ['नेपालगञ्ज'], aliases: ['banke'], district: 'Banke', municipalityType: 'sub_metropolitan', lat: 28.05, lng: 81.6167, population: 164444 },
          { id: 'np-ghorahi', name: 'Ghorahi', nativeNames: ['घोराही'], aliases: ['dang'], district: 'Dang', municipalityType: 'sub_metropolitan', lat: 28.048, lng: 82.4877, population: 200530 },
          { id: 'np-tulsipur', name: 'Tulsipur', nativeNames: ['तुलसीपुर'], district: 'Dang', municipalityType: 'sub_metropolitan', lat: 28.131, lng: 82.2973 },
          { id: 'np-palpa', name: 'Tansen', nativeNames: ['तानसेन'], aliases: ['palpa'], district: 'Palpa', municipalityType: 'municipality', lat: 27.8675, lng: 83.5467 },
        ],
      },
      {
        id: 'np-karnali',
        countryCode: 'NP',
        name: 'Karnali Province',
        adminType: 'Province',
        nativeNames: ['कर्णाली प्रदेश', 'Karnali'],
        aliases: ['karnali', 'province 6'],
        capitalCity: 'Birendranagar',
        lat: 28.6019,
        lng: 81.6339,
        localities: [
          { id: 'np-birendranagar', name: 'Birendranagar', nativeNames: ['वीरेन्द्रनगर', 'सुर्खेत'], aliases: ['surkhet'], district: 'Surkhet', municipalityType: 'municipality', lat: 28.6019, lng: 81.6339, population: 153863 },
          { id: 'np-jumla', name: 'Jumla', nativeNames: ['जुम्ला', 'चन्दननाथ'], aliases: ['chandannath'], district: 'Jumla', municipalityType: 'municipality', lat: 29.2747, lng: 82.1838 },
          { id: 'np-dailekh', name: 'Dailekh', nativeNames: ['दैलेख', 'नारायण'], aliases: ['narayan'], district: 'Dailekh', municipalityType: 'municipality', lat: 28.8442, lng: 81.7115 },
          { id: 'np-dolpa', name: 'Dunai', nativeNames: ['दुनै', 'डोल्पा'], aliases: ['dolpa'], district: 'Dolpa', municipalityType: 'municipality', lat: 28.9522, lng: 82.9053 },
        ],
      },
      {
        id: 'np-sudurpashchim',
        countryCode: 'NP',
        name: 'Sudurpashchim Province',
        adminType: 'Province',
        nativeNames: ['सुदूरपश्चिम प्रदेश', 'Sudurpashchim'],
        aliases: ['sudurpashchim', 'far western', 'province 7'],
        capitalCity: 'Godawari',
        lat: 28.7014,
        lng: 80.5898,
        localities: [
          { id: 'np-dhangadhi', name: 'Dhangadhi', nativeNames: ['धनगढी'], aliases: ['kailali'], district: 'Kailali', municipalityType: 'sub_metropolitan', lat: 28.7014, lng: 80.5898, population: 198792 },
          { id: 'np-mahendranagar', name: 'Mahendranagar', nativeNames: ['महेन्द्रनगर', 'भीमदत्त'], aliases: ['bhimdatta', 'kanchanpur'], district: 'Kanchanpur', municipalityType: 'municipality', lat: 28.9639, lng: 80.1778, population: 122320 },
          { id: 'np-dadeldhura', name: 'Dadeldhura', nativeNames: ['डडेल्धुरा', 'अमरगढी'], aliases: ['amargadhi'], district: 'Dadeldhura', municipalityType: 'municipality', lat: 29.2981, lng: 80.5806 },
          { id: 'np-tikapur', name: 'Tikapur', nativeNames: ['टीकापुर'], district: 'Kailali', municipalityType: 'municipality', lat: 28.5284, lng: 81.1194 },
        ],
      },
    ],
  },

  IN: {
    countryCode: 'IN',
    countryName: 'India',
    adminLevelLabel: 'State / UT',
    regions: [
      {
        id: 'in-mh',
        countryCode: 'IN',
        name: 'Maharashtra',
        adminType: 'State',
        nativeNames: ['महाराष्ट्र'],
        capitalCity: 'Mumbai',
        lat: 19.076,
        lng: 72.8777,
        localities: [
          { id: 'in-mumbai', name: 'Mumbai', nativeNames: ['मुंबई', 'बंबई'], aliases: ['bombay'], district: 'Mumbai City', municipalityType: 'metropolitan', lat: 19.076, lng: 72.8777 },
          { id: 'in-pune', name: 'Pune', nativeNames: ['पुणे'], district: 'Pune', municipalityType: 'metropolitan', lat: 18.5204, lng: 73.8567 },
          { id: 'in-nagpur', name: 'Nagpur', nativeNames: ['नागपुर'], district: 'Nagpur', municipalityType: 'city', lat: 21.1458, lng: 79.0882 },
          { id: 'in-nashik', name: 'Nashik', district: 'Nashik', municipalityType: 'city', lat: 19.9975, lng: 73.7898 },
        ],
      },
      {
        id: 'in-dl',
        countryCode: 'IN',
        name: 'Delhi',
        adminType: 'Union Territory',
        nativeNames: ['दिल्ली', 'नई दिल्ली'],
        capitalCity: 'New Delhi',
        lat: 28.6139,
        lng: 77.209,
        localities: [
          { id: 'in-newdelhi', name: 'New Delhi', nativeNames: ['नई दिल्ली'], aliases: ['delhi', 'ncr'], district: 'New Delhi', municipalityType: 'metropolitan', lat: 28.6139, lng: 77.209 },
        ],
      },
      {
        id: 'in-up',
        countryCode: 'IN',
        name: 'Uttar Pradesh',
        adminType: 'State',
        nativeNames: ['उत्तर प्रदेश'],
        capitalCity: 'Lucknow',
        lat: 26.8467,
        lng: 80.9462,
        localities: [
          { id: 'in-lucknow', name: 'Lucknow', nativeNames: ['लखनऊ'], district: 'Lucknow', municipalityType: 'metropolitan', lat: 26.8467, lng: 80.9462 },
          { id: 'in-varanasi', name: 'Varanasi', nativeNames: ['वाराणसी'], district: 'Varanasi', municipalityType: 'city', lat: 25.3176, lng: 82.9739 },
          { id: 'in-noida', name: 'Noida', district: 'Gautam Buddha Nagar', municipalityType: 'city', lat: 28.5355, lng: 77.391 },
          { id: 'in-kanpur', name: 'Kanpur', district: 'Kanpur Nagar', municipalityType: 'city', lat: 26.4499, lng: 80.3319 },
        ],
      },
      {
        id: 'in-br',
        countryCode: 'IN',
        name: 'Bihar',
        adminType: 'State',
        nativeNames: ['बिहार'],
        capitalCity: 'Patna',
        lat: 25.5941,
        lng: 85.1376,
        localities: [
          { id: 'in-patna', name: 'Patna', nativeNames: ['पटना'], district: 'Patna', municipalityType: 'city', lat: 25.5941, lng: 85.1376 },
          { id: 'in-gaya', name: 'Gaya', district: 'Gaya', municipalityType: 'city', lat: 24.7914, lng: 85.0002 },
          { id: 'in-muzaffarpur', name: 'Muzaffarpur', district: 'Muzaffarpur', municipalityType: 'city', lat: 26.1197, lng: 85.391 },
        ],
      },
      {
        id: 'in-wb',
        countryCode: 'IN',
        name: 'West Bengal',
        adminType: 'State',
        nativeNames: ['পশ্চিমবঙ্গ'],
        capitalCity: 'Kolkata',
        lat: 22.5726,
        lng: 88.3639,
        localities: [
          { id: 'in-kolkata', name: 'Kolkata', nativeNames: ['কলকাতা'], aliases: ['calcutta'], district: 'Kolkata', municipalityType: 'metropolitan', lat: 22.5726, lng: 88.3639 },
          { id: 'in-siliguri', name: 'Siliguri', district: 'Darjeeling', municipalityType: 'city', lat: 26.7271, lng: 88.3953 },
        ],
      },
      {
        id: 'in-ka',
        countryCode: 'IN',
        name: 'Karnataka',
        adminType: 'State',
        nativeNames: ['ಕರ್ನಾಟಕ'],
        capitalCity: 'Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
        localities: [
          { id: 'in-bengaluru', name: 'Bengaluru', aliases: ['bangalore'], district: 'Bengaluru Urban', municipalityType: 'metropolitan', lat: 12.9716, lng: 77.5946 },
          { id: 'in-mysuru', name: 'Mysuru', aliases: ['mysore'], district: 'Mysuru', municipalityType: 'city', lat: 12.2958, lng: 76.6394 },
        ],
      },
      {
        id: 'in-tn',
        countryCode: 'IN',
        name: 'Tamil Nadu',
        adminType: 'State',
        nativeNames: ['தமிழ்நாடு'],
        capitalCity: 'Chennai',
        lat: 13.0827,
        lng: 80.2707,
        localities: [
          { id: 'in-chennai', name: 'Chennai', aliases: ['madras'], district: 'Chennai', municipalityType: 'metropolitan', lat: 13.0827, lng: 80.2707 },
          { id: 'in-coimbatore', name: 'Coimbatore', district: 'Coimbatore', municipalityType: 'city', lat: 11.0168, lng: 76.9558 },
        ],
      },
      {
        id: 'in-kl',
        countryCode: 'IN',
        name: 'Kerala',
        adminType: 'State',
        nativeNames: ['കേരളം'],
        capitalCity: 'Thiruvananthapuram',
        lat: 8.5241,
        lng: 76.9366,
        localities: [
          { id: 'in-kochi', name: 'Kochi', aliases: ['cochin'], district: 'Ernakulam', municipalityType: 'city', lat: 9.9312, lng: 76.2673 },
          { id: 'in-tvm', name: 'Thiruvananthapuram', aliases: ['trivandrum'], district: 'Thiruvananthapuram', municipalityType: 'city', lat: 8.5241, lng: 76.9366 },
        ],
      },
      {
        id: 'in-tg',
        countryCode: 'IN',
        name: 'Telangana',
        adminType: 'State',
        capitalCity: 'Hyderabad',
        lat: 17.385,
        lng: 78.4867,
        localities: [
          { id: 'in-hyderabad', name: 'Hyderabad', district: 'Hyderabad', municipalityType: 'metropolitan', lat: 17.385, lng: 78.4867 },
        ],
      },
      {
        id: 'in-ap',
        countryCode: 'IN',
        name: 'Andhra Pradesh',
        adminType: 'State',
        capitalCity: 'Amaravati',
        lat: 16.5062,
        lng: 80.648,
        localities: [
          { id: 'in-visakhapatnam', name: 'Visakhapatnam', district: 'Visakhapatnam', municipalityType: 'city', lat: 17.6868, lng: 83.2185 },
          { id: 'in-vijayawada', name: 'Vijayawada', district: 'NTR', municipalityType: 'city', lat: 16.5062, lng: 80.648 },
        ],
      },
      {
        id: 'in-gj',
        countryCode: 'IN',
        name: 'Gujarat',
        adminType: 'State',
        capitalCity: 'Gandhinagar',
        lat: 23.0225,
        lng: 72.5714,
        localities: [
          { id: 'in-ahmedabad', name: 'Ahmedabad', district: 'Ahmedabad', municipalityType: 'metropolitan', lat: 23.0225, lng: 72.5714 },
          { id: 'in-surat', name: 'Surat', district: 'Surat', municipalityType: 'city', lat: 21.1702, lng: 72.8311 },
        ],
      },
      {
        id: 'in-rj',
        countryCode: 'IN',
        name: 'Rajasthan',
        adminType: 'State',
        capitalCity: 'Jaipur',
        lat: 26.9124,
        lng: 75.7873,
        localities: [
          { id: 'in-jaipur', name: 'Jaipur', district: 'Jaipur', municipalityType: 'metropolitan', lat: 26.9124, lng: 75.7873 },
          { id: 'in-jodhpur', name: 'Jodhpur', district: 'Jodhpur', municipalityType: 'city', lat: 26.2389, lng: 73.0243 },
        ],
      },
      {
        id: 'in-mp',
        countryCode: 'IN',
        name: 'Madhya Pradesh',
        adminType: 'State',
        capitalCity: 'Bhopal',
        lat: 23.2599,
        lng: 77.4126,
        localities: [
          { id: 'in-bhopal', name: 'Bhopal', district: 'Bhopal', municipalityType: 'city', lat: 23.2599, lng: 77.4126 },
          { id: 'in-indore', name: 'Indore', district: 'Indore', municipalityType: 'city', lat: 22.7196, lng: 75.8577 },
        ],
      },
    ],
  },

  BD: {
    countryCode: 'BD',
    countryName: 'Bangladesh',
    adminLevelLabel: 'Division',
    regions: [
      { id: 'bd-dhaka', countryCode: 'BD', name: 'Dhaka Division', adminType: 'Division', nativeNames: ['ঢাকা'], capitalCity: 'Dhaka', lat: 23.8103, lng: 90.4125, localities: [{ id: 'bd-dhaka-city', name: 'Dhaka', nativeNames: ['ঢাকা'], aliases: ['dacca'], district: 'Dhaka', municipalityType: 'metropolitan', lat: 23.8103, lng: 90.4125 }, { id: 'bd-narayanganj', name: 'Narayanganj', district: 'Narayanganj', municipalityType: 'city', lat: 23.6238, lng: 90.5 }] },
      { id: 'bd-chattogram', countryCode: 'BD', name: 'Chattogram Division', adminType: 'Division', nativeNames: ['চট্টগ্রাম'], aliases: ['chittagong'], capitalCity: 'Chattogram', lat: 22.3569, lng: 91.7832, localities: [{ id: 'bd-chattogram-city', name: 'Chattogram', aliases: ['chittagong'], nativeNames: ['চট্টগ্রাম'], district: 'Chattogram', municipalityType: 'metropolitan', lat: 22.3569, lng: 91.7832 }, { id: 'bd-coxsbazar', name: "Cox's Bazar", district: "Cox's Bazar", municipalityType: 'town', lat: 21.4272, lng: 92.0058 }] },
      { id: 'bd-sylhet', countryCode: 'BD', name: 'Sylhet Division', adminType: 'Division', nativeNames: ['সিলেট'], capitalCity: 'Sylhet', lat: 24.8949, lng: 91.8687, localities: [{ id: 'bd-sylhet-city', name: 'Sylhet', nativeNames: ['সিলেট'], district: 'Sylhet', municipalityType: 'city', lat: 24.8949, lng: 91.8687 }] },
      { id: 'bd-khulna', countryCode: 'BD', name: 'Khulna Division', adminType: 'Division', nativeNames: ['খুলনা'], capitalCity: 'Khulna', lat: 22.8456, lng: 89.5403, localities: [{ id: 'bd-khulna-city', name: 'Khulna', nativeNames: ['খুলনা'], district: 'Khulna', municipalityType: 'city', lat: 22.8456, lng: 89.5403 }] },
      { id: 'bd-rajshahi', countryCode: 'BD', name: 'Rajshahi Division', adminType: 'Division', nativeNames: ['রাজশাহী'], capitalCity: 'Rajshahi', lat: 24.3745, lng: 88.6042, localities: [{ id: 'bd-rajshahi-city', name: 'Rajshahi', nativeNames: ['রাজশাহী'], district: 'Rajshahi', municipalityType: 'city', lat: 24.3745, lng: 88.6042 }] },
      { id: 'bd-rangpur', countryCode: 'BD', name: 'Rangpur Division', adminType: 'Division', nativeNames: ['রংপুর'], capitalCity: 'Rangpur', lat: 25.7439, lng: 89.2752, localities: [{ id: 'bd-rangpur-city', name: 'Rangpur', nativeNames: ['রংপুর'], district: 'Rangpur', municipalityType: 'city', lat: 25.7439, lng: 89.2752 }] },
      { id: 'bd-barishal', countryCode: 'BD', name: 'Barishal Division', adminType: 'Division', nativeNames: ['বরিশাল'], capitalCity: 'Barishal', lat: 22.701, lng: 90.3535, localities: [{ id: 'bd-barishal-city', name: 'Barishal', aliases: ['barisal'], nativeNames: ['বরিশাল'], district: 'Barishal', municipalityType: 'city', lat: 22.701, lng: 90.3535 }] },
    ],
  },

  PK: {
    countryCode: 'PK',
    countryName: 'Pakistan',
    adminLevelLabel: 'Province / Territory',
    regions: [
      { id: 'pk-ict', countryCode: 'PK', name: 'Islamabad Capital Territory', adminType: 'Capital Territory', nativeNames: ['اسلام آباد'], capitalCity: 'Islamabad', lat: 33.6844, lng: 73.0479, localities: [{ id: 'pk-islamabad', name: 'Islamabad', nativeNames: ['اسلام آباد'], district: 'Islamabad', municipalityType: 'metropolitan', lat: 33.6844, lng: 73.0479 }] },
      { id: 'pk-punjab', countryCode: 'PK', name: 'Punjab', adminType: 'Province', nativeNames: ['پنجاب'], capitalCity: 'Lahore', lat: 31.5204, lng: 74.3587, localities: [{ id: 'pk-lahore', name: 'Lahore', nativeNames: ['لاہور'], district: 'Lahore', municipalityType: 'metropolitan', lat: 31.5204, lng: 74.3587 }, { id: 'pk-rawalpindi', name: 'Rawalpindi', district: 'Rawalpindi', municipalityType: 'city', lat: 33.5651, lng: 73.0169 }, { id: 'pk-faisalabad', name: 'Faisalabad', district: 'Faisalabad', municipalityType: 'city', lat: 31.4504, lng: 73.135 }] },
      { id: 'pk-sindh', countryCode: 'PK', name: 'Sindh', adminType: 'Province', nativeNames: ['سندھ'], capitalCity: 'Karachi', lat: 24.8607, lng: 67.0011, localities: [{ id: 'pk-karachi', name: 'Karachi', nativeNames: ['کراچی'], district: 'Karachi', municipalityType: 'metropolitan', lat: 24.8607, lng: 67.0011 }, { id: 'pk-hyderabad', name: 'Hyderabad (Sindh)', district: 'Hyderabad', municipalityType: 'city', lat: 25.396, lng: 68.3578 }] },
      { id: 'pk-kp', countryCode: 'PK', name: 'Khyber Pakhtunkhwa', adminType: 'Province', nativeNames: ['خیبر پختونخوا'], aliases: ['kpk'], capitalCity: 'Peshawar', lat: 34.0151, lng: 71.5249, localities: [{ id: 'pk-peshawar', name: 'Peshawar', nativeNames: ['پشاور'], district: 'Peshawar', municipalityType: 'city', lat: 34.0151, lng: 71.5249 }] },
      { id: 'pk-balochistan', countryCode: 'PK', name: 'Balochistan', adminType: 'Province', nativeNames: ['بلوچستان'], capitalCity: 'Quetta', lat: 30.1798, lng: 66.975, localities: [{ id: 'pk-quetta', name: 'Quetta', nativeNames: ['کوئٹہ'], district: 'Quetta', municipalityType: 'city', lat: 30.1798, lng: 66.975 }, { id: 'pk-gwadar', name: 'Gwadar', district: 'Gwadar', municipalityType: 'town', lat: 25.1264, lng: 62.3225 }] },
    ],
  },

  LK: {
    countryCode: 'LK',
    countryName: 'Sri Lanka',
    adminLevelLabel: 'Province',
    regions: [
      { id: 'lk-western', countryCode: 'LK', name: 'Western Province', adminType: 'Province', nativeNames: ['බස්නාහිර පළාත'], capitalCity: 'Colombo', lat: 6.9271, lng: 79.8612, localities: [{ id: 'lk-colombo', name: 'Colombo', nativeNames: ['කොළඹ', 'கொழும்பு'], district: 'Colombo', municipalityType: 'metropolitan', lat: 6.9271, lng: 79.8612 }, { id: 'lk-srijayawardenepura', name: 'Sri Jayawardenepura Kotte', district: 'Colombo', municipalityType: 'city', lat: 6.8941, lng: 79.9025 }] },
      { id: 'lk-central', countryCode: 'LK', name: 'Central Province', adminType: 'Province', capitalCity: 'Kandy', lat: 7.2906, lng: 80.6337, localities: [{ id: 'lk-kandy', name: 'Kandy', nativeNames: ['මහනුවර'], district: 'Kandy', municipalityType: 'city', lat: 7.2906, lng: 80.6337 }] },
      { id: 'lk-southern', countryCode: 'LK', name: 'Southern Province', adminType: 'Province', capitalCity: 'Galle', lat: 6.0535, lng: 80.221, localities: [{ id: 'lk-galle', name: 'Galle', district: 'Galle', municipalityType: 'city', lat: 6.0535, lng: 80.221 }] },
      { id: 'lk-northern', countryCode: 'LK', name: 'Northern Province', adminType: 'Province', capitalCity: 'Jaffna', lat: 9.6615, lng: 80.0255, localities: [{ id: 'lk-jaffna', name: 'Jaffna', nativeNames: ['யாழ்ப்பாணம்'], district: 'Jaffna', municipalityType: 'city', lat: 9.6615, lng: 80.0255 }] },
    ],
  },

  BT: {
    countryCode: 'BT',
    countryName: 'Bhutan',
    adminLevelLabel: 'Region / Dzongkhag',
    regions: [
      { id: 'bt-west', countryCode: 'BT', name: 'Western Bhutan', adminType: 'Region', capitalCity: 'Thimphu', lat: 27.4728, lng: 89.6393, localities: [{ id: 'bt-thimphu', name: 'Thimphu', nativeNames: ['ཐིམ་ཕུ'], district: 'Thimphu', municipalityType: 'city', lat: 27.4728, lng: 89.6393 }, { id: 'bt-paro', name: 'Paro', district: 'Paro', municipalityType: 'town', lat: 27.4287, lng: 89.4164 }, { id: 'bt-phuntsholing', name: 'Phuntsholing', district: 'Chukha', municipalityType: 'town', lat: 26.8516, lng: 89.3884 }] },
      { id: 'bt-central', countryCode: 'BT', name: 'Central & Eastern Bhutan', adminType: 'Region', capitalCity: 'Bumthang', lat: 27.5471, lng: 90.7536, localities: [{ id: 'bt-trashigang', name: 'Trashigang', district: 'Trashigang', municipalityType: 'town', lat: 27.3331, lng: 91.5542 }] },
    ],
  },

  MV: {
    countryCode: 'MV',
    countryName: 'Maldives',
    adminLevelLabel: 'Atoll Group',
    regions: [
      { id: 'mv-male', countryCode: 'MV', name: 'Malé & Kaafu Atoll', adminType: 'Atoll Group', nativeNames: ['މާލެ'], capitalCity: 'Malé', lat: 4.1755, lng: 73.5093, localities: [{ id: 'mv-male-city', name: 'Malé', nativeNames: ['މާލެ'], aliases: ['male', 'hulhumale'], district: 'Kaafu', municipalityType: 'city', lat: 4.1755, lng: 73.5093 }] },
      { id: 'mv-addu', countryCode: 'MV', name: 'Addu Atoll', adminType: 'Atoll Group', capitalCity: 'Addu City', lat: -0.6301, lng: 73.1586, localities: [{ id: 'mv-addu-city', name: 'Addu City', district: 'Seenu', municipalityType: 'atoll', lat: -0.6301, lng: 73.1586 }] },
    ],
  },

  AF: {
    countryCode: 'AF',
    countryName: 'Afghanistan',
    adminLevelLabel: 'Province',
    regions: [
      { id: 'af-kabul', countryCode: 'AF', name: 'Kabul Province', adminType: 'Province', nativeNames: ['کابل'], capitalCity: 'Kabul', lat: 34.5553, lng: 69.2075, localities: [{ id: 'af-kabul-city', name: 'Kabul', nativeNames: ['کابل'], district: 'Kabul', municipalityType: 'metropolitan', lat: 34.5553, lng: 69.2075 }] },
      { id: 'af-herat', countryCode: 'AF', name: 'Herat Province', adminType: 'Province', nativeNames: ['هرات'], capitalCity: 'Herat', lat: 34.3529, lng: 62.204, localities: [{ id: 'af-herat-city', name: 'Herat', nativeNames: ['هرات'], district: 'Herat', municipalityType: 'city', lat: 34.3529, lng: 62.204 }] },
      { id: 'af-kandahar', countryCode: 'AF', name: 'Kandahar Province', adminType: 'Province', nativeNames: ['کندهار'], capitalCity: 'Kandahar', lat: 31.6289, lng: 65.7372, localities: [{ id: 'af-kandahar-city', name: 'Kandahar', nativeNames: ['کندهار'], district: 'Kandahar', municipalityType: 'city', lat: 31.6289, lng: 65.7372 }] },
      { id: 'af-balkh', countryCode: 'AF', name: 'Balkh Province', adminType: 'Province', capitalCity: 'Mazar-i-Sharif', lat: 36.7099, lng: 67.1109, localities: [{ id: 'af-mazar', name: 'Mazar-i-Sharif', district: 'Balkh', municipalityType: 'city', lat: 36.7099, lng: 67.1109 }] },
    ],
  },

  US: {
    countryCode: 'US',
    countryName: 'United States',
    adminLevelLabel: 'State',
    regions: [
      { id: 'us-ca', countryCode: 'US', name: 'California', adminType: 'State', capitalCity: 'Sacramento', lat: 36.7783, lng: -119.4179, localities: [{ id: 'us-sf', name: 'San Francisco', district: 'San Francisco County', municipalityType: 'city', lat: 37.7749, lng: -122.4194 }, { id: 'us-la', name: 'Los Angeles', district: 'Los Angeles County', municipalityType: 'metropolitan', lat: 34.0522, lng: -118.2437 }, { id: 'us-sac', name: 'Sacramento', district: 'Sacramento County', municipalityType: 'city', lat: 38.5816, lng: -121.4944 }] },
      { id: 'us-ny', countryCode: 'US', name: 'New York', adminType: 'State', capitalCity: 'Albany', lat: 40.7128, lng: -74.006, localities: [{ id: 'us-nyc', name: 'New York City', aliases: ['manhattan', 'brooklyn'], district: 'New York County', municipalityType: 'metropolitan', lat: 40.7128, lng: -74.006 }] },
      { id: 'us-dc', countryCode: 'US', name: 'District of Columbia', adminType: 'Capital Territory', capitalCity: 'Washington, D.C.', lat: 38.9072, lng: -77.0369, localities: [{ id: 'us-washdc', name: 'Washington, D.C.', aliases: ['washington dc'], municipalityType: 'city', lat: 38.9072, lng: -77.0369 }] },
    ],
  },

  GB: {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    adminLevelLabel: 'Nation / Region',
    regions: [
      { id: 'gb-eng', countryCode: 'GB', name: 'England', adminType: 'Region', capitalCity: 'London', lat: 51.5072, lng: -0.1276, localities: [{ id: 'gb-london', name: 'London', municipalityType: 'metropolitan', lat: 51.5072, lng: -0.1276 }, { id: 'gb-manchester', name: 'Manchester', municipalityType: 'city', lat: 53.4808, lng: -2.2426 }] },
      { id: 'gb-sct', countryCode: 'GB', name: 'Scotland', adminType: 'Region', capitalCity: 'Edinburgh', lat: 55.9533, lng: -3.1883, localities: [{ id: 'gb-edinburgh', name: 'Edinburgh', municipalityType: 'city', lat: 55.9533, lng: -3.1883 }] },
    ],
  },

  JP: {
    countryCode: 'JP',
    countryName: 'Japan',
    adminLevelLabel: 'Prefecture / Region',
    regions: [
      { id: 'jp-kanto', countryCode: 'JP', name: 'Tokyo / Kanto', adminType: 'Region', nativeNames: ['東京', '関東'], capitalCity: 'Tokyo', lat: 35.6762, lng: 139.6503, localities: [{ id: 'jp-tokyo', name: 'Tokyo', nativeNames: ['東京'], municipalityType: 'metropolitan', lat: 35.6762, lng: 139.6503 }] },
      { id: 'jp-kansai', countryCode: 'JP', name: 'Osaka / Kansai', adminType: 'Region', nativeNames: ['大阪'], capitalCity: 'Osaka', lat: 34.6937, lng: 135.5023, localities: [{ id: 'jp-osaka', name: 'Osaka', nativeNames: ['大阪'], municipalityType: 'metropolitan', lat: 34.6937, lng: 135.5023 }] },
    ],
  },

  KE: {
    countryCode: 'KE',
    countryName: 'Kenya',
    adminLevelLabel: 'County / Region',
    regions: [
      { id: 'ke-nairobi', countryCode: 'KE', name: 'Nairobi County', adminType: 'Region', capitalCity: 'Nairobi', lat: -1.2921, lng: 36.8219, localities: [{ id: 'ke-nairobi-city', name: 'Nairobi', municipalityType: 'metropolitan', lat: -1.2921, lng: 36.8219 }] },
      { id: 'ke-mombasa', countryCode: 'KE', name: 'Mombasa County', adminType: 'Region', capitalCity: 'Mombasa', lat: -4.0435, lng: 39.6682, localities: [{ id: 'ke-mombasa-city', name: 'Mombasa', municipalityType: 'city', lat: -4.0435, lng: 39.6682 }] },
    ],
  },
};

export function getCountryGeoHierarchy(
  countryCode: string,
  allCountries?: CountryProfile[]
): CountryGeoHierarchy | null {
  const code = countryCode.trim().toUpperCase();
  if (!code || code === 'GLOBAL') return null;
  if (GEO_HIERARCHIES[code]) return GEO_HIERARCHIES[code];

  const match = allCountries?.find((c) => c.code.toUpperCase() === code);
  if (!match) return null;

  return {
    countryCode: match.code,
    countryName: match.name,
    adminLevelLabel: 'Region / Capital',
    regions: [
      {
        id: `${match.code.toLowerCase()}-capital-region`,
        countryCode: match.code,
        name: match.subregion || match.continent || 'Capital Region',
        adminType: 'Region',
        capitalCity: match.capital !== 'N/A' ? match.capital : match.name,
        lat: match.lat,
        lng: match.lng,
        localities:
          match.capital && match.capital !== 'N/A'
            ? [
                {
                  id: `${match.code.toLowerCase()}-capital`,
                  name: match.capital,
                  municipalityType: 'city',
                  lat: match.lat,
                  lng: match.lng,
                },
              ]
            : [],
      },
    ],
  };
}

export function searchGeoLocalities(
  query: string,
  countryCodeFilter?: string
): Array<{
  countryCode: string;
  countryName: string;
  regionName: string;
  locality: LocalityNode;
}> {
  const q = query.trim().toLowerCase();
  const out: Array<{
    countryCode: string;
    countryName: string;
    regionName: string;
    locality: LocalityNode;
  }> = [];

  for (const hierarchy of Object.values(GEO_HIERARCHIES)) {
    if (countryCodeFilter && countryCodeFilter !== 'GLOBAL' && hierarchy.countryCode !== countryCodeFilter.toUpperCase()) {
      continue;
    }
    for (const region of hierarchy.regions) {
      for (const loc of region.localities) {
        const hay = [
          loc.name,
          loc.district || '',
          region.name,
          hierarchy.countryName,
          ...(loc.nativeNames || []),
          ...(loc.aliases || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!q || hay.includes(q)) {
          out.push({
            countryCode: hierarchy.countryCode,
            countryName: hierarchy.countryName,
            regionName: region.name,
            locality: loc,
          });
        }
      }
    }
  }
  return out;
}

export interface SubnationalDetectionResult {
  adminRegion?: string;
  city?: string;
  district?: string;
  affectedRegions: string[];
  affectedCities: string[];
  isPolicyAffectingRegion: boolean;
  localImpactScore: number;
  scopeHint?: NewsScope;
  lat?: number;
  lng?: number;
}

const NATIONAL_POLICY_IMPACT_RE =
  /(budget|central bank|reserve bank|rbi|rastra bank|monetary policy|supreme court|parliament|cabinet|federal|nationwide|ministry|tax|gst|vat|tariff|fuel price|petrol|diesel|electricity|power tariff|interest rate|inflation|earthquake alert|monsoon|cyclone|flood warning|national highway|visa|telecom|election commission|minimum wage|railways|aviation)/i;

const LOCAL_EVENT_SIGNAL_RE =
  /(municipality|metropolitan|mayor|ward|district|traffic|metro rail|local police|civic|water supply|power outage|landslide|flood|flash flood|school|hospital|airport|road closure|bus|market|protest|fire|accident|earthquake|rain|weather|नगर|वडा|महानगर|जिल्ला)/i;

const DATELINE_DIPLOMATIC_RE =
  /(bilateral|summit|ambassador|foreign minister|embassy|united nations|nato|g20|g7|brics|asean|saarc|peace talks|joint statement|state visit|trade delegation)/i;

/**
 * Identifies sub-national event locations, affected provinces/states/cities,
 * and distinguishes headline-only city mentions from true local events and national policy impacts.
 */
export function detectSubnationalImpact(
  title: string,
  description = '',
  countryCode?: string,
  options?: { adminRegion?: string; city?: string; scope?: NewsScope }
): SubnationalDetectionResult {
  const combined = `${title} ${description}`.trim();
  const lower = combined.toLowerCase();
  const titleLower = title.toLowerCase();
  const code = countryCode?.trim().toUpperCase();
  const hierarchy = code ? GEO_HIERARCHIES[code] : undefined;

  const publisherRegion = options?.adminRegion;
  const publisherCity = options?.city;
  const publisherScope = options?.scope;

  const affectedRegions = new Set<string>();
  const affectedCities = new Set<string>();
  let primaryRegion: AdminRegionNode | undefined;
  let primaryLocality: LocalityNode | undefined;
  let bodyMatchedLocality = false;

  if (hierarchy) {
    for (const region of hierarchy.regions) {
      const regionTerms = [
        region.name,
        region.name.replace(/\s+province$/i, ''),
        ...(region.nativeNames || []),
        ...(region.aliases || []),
      ];
      if (regionTerms.some((term) => term.length >= 3 && lower.includes(term.toLowerCase()))) {
        affectedRegions.add(region.name);
        if (!primaryRegion) primaryRegion = region;
      }

      for (const loc of region.localities) {
        const locTerms = [loc.name, loc.district || '', ...(loc.nativeNames || []), ...(loc.aliases || [])];
        if (locTerms.some((term) => term.length >= 3 && lower.includes(term.toLowerCase()))) {
          affectedCities.add(loc.name);
          affectedRegions.add(region.name);
          if (locTerms.some((term) => term.length >= 3 && description.toLowerCase().includes(term.toLowerCase()))) {
            bodyMatchedLocality = true;
          }
          if (!primaryLocality) {
            primaryLocality = loc;
            primaryRegion = region;
          }
        }
      }
    }
  }

  // Fallback to publisher geographic metadata when article omits explicit city name
  if (!primaryRegion && publisherRegion) {
    affectedRegions.add(publisherRegion);
  }
  if (!primaryLocality && publisherCity) {
    affectedCities.add(publisherCity);
  }

  const isPolicyAffectingRegion = Boolean(code && NATIONAL_POLICY_IMPACT_RE.test(lower));
  const hasLocalEventSignals = LOCAL_EVENT_SIGNAL_RE.test(lower);
  const isDiplomaticDateline = DATELINE_DIPLOMATIC_RE.test(lower);

  // Do NOT classify an article as 'local' simply because a capital/city name appeared in the headline
  const headlineOnlyCityMention =
    Boolean(primaryLocality) &&
    !bodyMatchedLocality &&
    !hasLocalEventSignals &&
    publisherScope !== 'local' &&
    isDiplomaticDateline;

  let scopeHint: NewsScope | undefined = publisherScope;
  if (isDiplomaticDateline && !hasLocalEventSignals && publisherScope !== 'local') {
    scopeHint = 'national';
  } else if (publisherScope === 'local' && !isDiplomaticDateline) {
    scopeHint = 'local';
  } else if (primaryLocality && !headlineOnlyCityMention && (hasLocalEventSignals || bodyMatchedLocality)) {
    scopeHint = 'local';
  } else if (primaryRegion && !isDiplomaticDateline) {
    scopeHint = 'regional';
  } else if (isPolicyAffectingRegion) {
    scopeHint = 'national';
  }

  // Compute local impact score (0-100): high for direct local incidents AND national policy affecting metro areas
  let localImpactScore = 25;
  if (publisherScope === 'local') localImpactScore += 28;
  else if (publisherScope === 'regional') localImpactScore += 18;
  if (primaryLocality && !headlineOnlyCityMention) localImpactScore += 24;
  if (primaryRegion) localImpactScore += 12;
  if (hasLocalEventSignals) localImpactScore += 16;
  if (isPolicyAffectingRegion) localImpactScore = Math.max(localImpactScore, 70);
  if (headlineOnlyCityMention && titleLower.length > 0) {
    localImpactScore = Math.min(localImpactScore, 45);
  }
  localImpactScore = Math.max(10, Math.min(100, localImpactScore));

  return {
    adminRegion: primaryRegion?.name || publisherRegion,
    city: primaryLocality?.name || publisherCity,
    district: primaryLocality?.district,
    affectedRegions: Array.from(affectedRegions),
    affectedCities: Array.from(affectedCities),
    isPolicyAffectingRegion,
    localImpactScore,
    scopeHint,
    lat: primaryLocality?.lat ?? primaryRegion?.lat,
    lng: primaryLocality?.lng ?? primaryRegion?.lng,
  };
}

/**
 * Matches reverse-geocoded GPS/IP location hints (state/province & city)
 * to canonical Watch24 AdminRegionNode and LocalityNode names.
 */
export function matchLocationToHierarchy(
  countryCode: string,
  stateHint?: string,
  cityHint?: string
): { adminRegion?: string; city?: string } {
  const code = countryCode.trim().toUpperCase();
  const hierarchy = GEO_HIERARCHIES[code];
  const cleanState = (stateHint || '').trim();
  const cleanCity = (cityHint || '').trim();

  if (!hierarchy) {
    return {
      adminRegion: cleanState || undefined,
      city: cleanCity || undefined,
    };
  }

  let matchedRegion: AdminRegionNode | undefined;
  let matchedCity: LocalityNode | undefined;

  if (cleanCity) {
    const cityLow = cleanCity.toLowerCase();
    for (const region of hierarchy.regions) {
      for (const loc of region.localities) {
        const terms = [loc.name, loc.district || '', ...(loc.nativeNames || []), ...(loc.aliases || [])];
        if (terms.some((t) => t && (cityLow.includes(t.toLowerCase()) || t.toLowerCase().includes(cityLow)))) {
          matchedCity = loc;
          matchedRegion = region;
          break;
        }
      }
      if (matchedCity) break;
    }
  }

  if (!matchedRegion && cleanState) {
    const stateLow = cleanState.toLowerCase().replace(/\s+(province|state|division)$/i, '').trim();
    for (const region of hierarchy.regions) {
      const terms = [
        region.name,
        region.name.replace(/\s+(province|state|division)$/i, ''),
        ...(region.nativeNames || []),
        ...(region.aliases || []),
      ];
      if (terms.some((t) => t && (stateLow.includes(t.toLowerCase()) || t.toLowerCase().includes(stateLow)))) {
        matchedRegion = region;
        break;
      }
    }
  }

  return {
    adminRegion: matchedRegion?.name || (cleanState || undefined),
    city: matchedCity?.name || (cleanCity || undefined),
  };
}
