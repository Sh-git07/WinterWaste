import type { FaqEntry } from './faq.types';

export const FAQ_EN: FaqEntry[] = [
  {
    id: 'what-is-winterwaste',
    question: 'What is WinterWaste?',
    keywords: ['what', 'winterwaste', 'about', 'purpose', 'winter', 'food', 'rescue'],
    answer:
      'WinterWaste rescues surplus food from winter weddings, hotel buffets, festive parties, and restaurants in Kanpur & Lucknow and delivers it to NGOs and night shelters while hot food is still safe.',
  },
  {
    id: 'safety-windows',
    question: 'What are the food safety pickup windows?',
    keywords: ['safety', 'window', 'hours', '2h', '24h', '12h', '48h', 'time', 'limit'],
    answer:
      'Maximum pickup time after cooking/preparation: Hot meals 2 hours, Bakery 12 hours, Packaged food 24 hours, Raw produce 48 hours. Longer deadlines are automatically rejected.',
  },
  {
    id: 'safety-certification',
    question: 'Does WinterWaste certify food safety?',
    keywords: ['certify', 'certification', 'fssai', 'inspection', 'guarantee', 'safe'],
    answer:
      'No. WinterWaste gives deterministic time-window guidance only. Donors and NGOs must still check temperature, packaging, smell, and allergens before serving.',
  },
  {
    id: 'pickup-code-what',
    question: 'What is the 4-digit pickup code?',
    keywords: ['pickup', 'code', 'pin', '4-digit', 'otp', 'handoff', 'number'],
    answer:
      'When a volunteer accepts a pickup, a random 4-digit code is generated. Only the donor sees it. The volunteer must enter this code at pickup to mark the food as collected.',
  },
  {
    id: 'pickup-code-who',
    question: 'Who can see my pickup code?',
    keywords: ['who', 'see', 'view', 'secret', 'pickup', 'code', 'volunteer', 'ngo'],
    answer:
      'Only the donor who posted the donation can see the pickup code. It is never sent to volunteers, NGOs, admins, notifications, or error logs.',
  },
  {
    id: 'pickup-code-locked',
    question: 'What happens if a volunteer enters the wrong pickup code?',
    keywords: ['wrong', 'code', 'lock', 'locked', 'attempts', '3', 'minutes', '5'],
    answer:
      'Volunteers get 3 tries. After 3 wrong attempts, collecting that donation is locked for 5 minutes for safety. Once the 5-minute lock expires, they can try again.',
  },
  {
    id: 'why-cant-claim',
    question: "Why can't I claim a donation?",
    keywords: ['why', 'claim', '409', 'cannot', 'error', 'already', 'claimed'],
    answer:
      'A listing can only be claimed by an NGO while AVAILABLE and before its pickup deadline. If another NGO claimed it milliseconds earlier or it expired, you receive a 409 conflict.',
  },
  {
    id: 'expired-listing',
    question: 'What happens when a listing expires?',
    keywords: ['expire', 'expired', 'deadline', 'passed', 'old', 'disappear'],
    answer:
      'Once pickupDeadline passes, reads lazily mark it EXPIRED and exclude it from the marketplace so NGOs never claim unsafe food.',
  },
  {
    id: 'hot-meal-countdown',
    question: 'How does the hot meal countdown and urgency work?',
    keywords: ['hot', 'meal', 'countdown', 'urgency', 'green', 'yellow', 'red', 'badge'],
    answer:
      'GREEN means >50% of the window remains, YELLOW means ≤50%, and RED means ≤20% or under 30 minutes left. Hot meals get a live minutes countdown.',
  },
  {
    id: 'night-shelter-boost',
    question: 'How does the night shelter priority work?',
    keywords: ['night', 'shelter', 'rain', 'basera', 'boost', 'bonus', 'ranking', 'match'],
    answer:
      'NGOs marked as a winter night shelter receive a +10 point (10%) ranking bonus on hot_meal donations, alongside distance (50%), daily capacity fit (25%), and diet match (15%).',
  },
  {
    id: 'how-impact-calculated',
    question: 'How are impact numbers calculated?',
    keywords: ['impact', 'stats', 'numbers', 'packets', 'calculated', 'count', 'global'],
    answer:
      'Impact counters on /impact update atomically only when an NGO confirms receipt (COMPLETED). Sample history seeded for demos is flagged and labelled clearly.',
  },
  {
    id: 'install-app',
    question: 'How do I install WinterWaste as an app?',
    keywords: ['install', 'pwa', 'app', 'phone', 'home', 'screen', 'android'],
    answer:
      'In Chrome/Edge on mobile or desktop, tap the "Install app" button in the header when it appears, or use your browser menu → "Add to Home Screen".',
  },
  {
    id: 'offline-support',
    question: 'Does WinterWaste work offline?',
    keywords: ['offline', 'internet', 'network', 'cache', 'wifi'],
    answer:
      'Static pages and Hindi/English fonts work offline, and you will see an offline banner. Live donations, claims, and pickup codes always require internet.',
  },
  {
    id: 'change-language',
    question: 'How do I switch between English and Hindi?',
    keywords: ['language', 'hindi', 'english', 'toggle', 'translate', 'हिन्दी'],
    answer:
      'Use the EN | हिन्दी toggle in the top navigation bar or on the landing page. Your choice is saved automatically.',
  },
  {
    id: 'give-feedback',
    question: 'How can I send feedback or report a bug?',
    keywords: ['feedback', 'bug', 'report', 'suggest', 'rating', 'comment'],
    answer:
      'Use the "Give feedback" option in the menu or click the "Send feedback" button here in the guide to rate 1–5 and leave a comment.',
  },
  {
    id: 'cancel-donation',
    question: 'Can a donor cancel a donation?',
    keywords: ['cancel', 'delete', 'remove', 'donor', 'stop'],
    answer:
      'Yes, a donor can cancel their own donation only while its status is AVAILABLE. Once an NGO claims it, it cannot be cancelled.',
  },
  {
    id: 'volunteer-edit-food',
    question: 'Can volunteers edit food details or quantity?',
    keywords: ['volunteer', 'edit', 'change', 'food', 'quantity', 'details'],
    answer:
      'No. For food-safety integrity, volunteers can only view food details and update delivery progress (accept, collect with code, deliver).',
  },
  {
    id: 'image-limit',
    question: 'Why are photos compressed to 150 KB?',
    keywords: ['photo', 'image', 'picture', '150', 'kb', 'size', 'upload'],
    answer:
      'Photos are compressed in your browser to ≤150 KB JPEG and stored in a separate DynamoDB item so marketplace lists stay fast and lightweight.',
  },
  {
    id: 'invite-code',
    question: 'Do I need an invite code to register?',
    keywords: ['invite', 'code', 'register', 'signup', 'pilot', '403'],
    answer:
      'During pilot testing, if an invite code is enabled by the organizer, the registration form shows an Invite Code field. Ask the pilot coordinator for the code.',
  },
  {
    id: 'areas-covered',
    question: 'Which cities and areas are supported?',
    keywords: ['city', 'cities', 'area', 'kanpur', 'lucknow', 'location', 'map'],
    answer:
      'WinterWaste currently includes 14 seeded localities across Kanpur (Civil Lines, Swaroop Nagar, Kakadeo, etc.) and Lucknow (Hazratganj, Gomti Nagar, Aliganj, etc.).',
  },
  {
    id: 'donor-sources',
    question: 'Who can donate surplus food?',
    keywords: ['donor', 'wedding', 'hotel', 'restaurant', 'party', 'home', 'kitchen'],
    answer:
      'Weddings, hotel buffets, festive parties, restaurants, and home kitchens can all register as Donors and post surplus food.',
  },
  {
    id: 'ist-timezone',
    question: 'What timezone are pickup times shown in?',
    keywords: ['timezone', 'ist', 'utc', 'time', 'clock', 'kolkata'],
    answer:
      'All dates and times are displayed in Indian Standard Time (Asia/Kolkata) and stored internally as UTC ISO timestamps.',
  },
  {
    id: 'allergens-diet',
    question: 'How are allergens and dietary tags handled?',
    keywords: ['allergen', 'allergens', 'diet', 'veg', 'jain', 'vegan', 'dairy', 'nuts'],
    answer:
      'Donors must select dietary tags (veg, non-veg, vegan, jain, eggetarian) and list allergens (like dairy, nuts, gluten) so NGOs can filter safely.',
  },
  {
    id: 'notifications-work',
    question: 'How do notifications work?',
    keywords: ['notification', 'notifications', 'alert', 'bell', 'sms', 'email'],
    answer:
      'Alerts appear in the in-app Notifications page (bell icon) for claims, volunteer assignment, collection, delivery, completion, and approaching deadlines.',
  },
  {
    id: 'admin-role',
    question: 'Can I register as an Admin?',
    keywords: ['admin', 'register', 'role', 'account'],
    answer:
      'No. Public registration only allows Donor, NGO, and Volunteer roles. Admin is a read-only seeded account for impact and pilot feedback review.',
  },
];
