// Content sourced from insidervillas.com
export const destinations = [
  { name: 'Mallorca', country: 'Spain', img: 'images/dest-mallorca.webp', villas: 120, blurb: 'Almond groves, hidden calas and the Serra de Tramuntana.' },
  { name: 'Portugal', country: 'Alentejo · Algarve · Douro', img: 'images/dest-portugal.webp', villas: 18, blurb: 'Cork-oak estates, Atlantic light and slow, long lunches.' },
  { name: 'Croatia', country: 'Hvar · Brač · Dubrovnik', img: 'images/dest-croatia.webp', villas: 14, blurb: 'Stone harbours and island-hopping on the Adriatic.' },
  { name: 'Italy', country: 'Tuscany · Capri · Sicily', img: 'images/dest-italy.webp', villas: 22, blurb: 'Vineyard estates, cypress lanes and la dolce vita.' },
  { name: 'Morocco', country: 'Marrakech · Ourika', img: 'images/dest-morocco.webp', villas: 9, blurb: 'Riads, Atlas peaks and candle-lit courtyards.' },
  { name: 'France', country: 'St Tropez · Courchevel · Paris', img: 'images/dest-france.webp', villas: 16, blurb: 'Riviera glamour, alpine chalets and Parisian icons.' },
];

export const villas = [
  { id: 'cas-sestadors', name: 'Cas Sestadors', place: 'Algaida, Mallorca, Spain', region: 'Mallorca', price: 11075, guests: 10, beds: 5, baths: 4, area: 600, img: 'images/villa-cas-sestadors.webp', tag: 'New', desc: 'A restored shepherd’s finca in the island’s rural heart, framed by dry-stone walls, olive trees and a long pool that faces the Tramuntana sunset.' },
  { id: 'villa-baula', name: 'Villa Baula', place: 'Pollensa, Mallorca, Spain', region: 'Mallorca', price: 20000, guests: 8, beds: 4, baths: 6, area: 450, img: 'images/villa-baula.webp', tag: 'Sea view', desc: 'Clean-lined architecture above the bay of Pollensa, with a horizon pool, shaded terraces and interiors that open fully to the landscape.' },
  { id: 'casa-da-volta', name: 'Casa da Volta', place: 'Grândola, Alentejo, Portugal', region: 'Portugal', price: 8660, guests: 12, beds: 6, baths: 6, area: 500, img: 'images/villa-casa-da-volta.webp', tag: 'Countryside', desc: 'A whitewashed Alentejo retreat among cork oaks and rice fields, minutes from the wild beaches of Comporta.' },
  { id: 'villa-mar-veri', name: 'Villa Mar Veri', place: 'Son Veri Nou, Mallorca, Spain', region: 'Mallorca', price: null, guests: 8, beds: 4, baths: 4, area: 694, img: 'images/villa-mar-veri.webp', tag: 'Seafront', desc: 'A contemporary seafront home with direct views across the Bay of Palma, a sunken lounge and an infinity pool that melts into the sea.' },
  { id: 'golden-rose-riad', name: 'Golden Rose Riad', place: 'Ourika, Morocco', region: 'Morocco', price: 14000, guests: 10, beds: 5, baths: 6, area: 450, img: 'images/villa-golden-rose.webp', tag: 'Insider Gem', desc: 'Rose-gold walls, carved cedar and lantern-lit courtyards at the foot of the Atlas Mountains. Fully staffed, with a private hammam.' },
  { id: 'mallorca-villa', name: 'Mallorca Villa', place: 'Santanyí, Mallorca, Spain', region: 'Mallorca', price: null, guests: 11, beds: 5, baths: 5, area: 500, img: 'images/villa-mallorca.webp', tag: 'Design', desc: 'A design-led estate near Santanyí’s honey-stone village, with tropical gardens, an outdoor kitchen and a pool pavilion.' },
];

export const collections = [
  'Castle Collection', 'Chalets', 'Countryside Villas', 'Design Villas', 'Eco Friendly Villas', 'Family-Friendly Villas',
  'Game of Thrones Locations', 'Golf Villas', 'Historic Villas', 'Insider Gems', 'Long-term Rentals', 'Pet Friendly Villas',
  'Seafront Villas', 'Serra de Tramuntana', 'Ski in Ski out Chalets', 'City Breaks', 'Beach Access', 'Villas with Elevator',
  'Hotel Facilities', 'Landing Strip / Helipad', 'Private Gym', 'Vineyard Estates', 'Wedding Villas', 'Wheelchair Friendly',
];

export const services = [
  { t: 'Private entertainment', d: 'DJs, live musicians and in-villa performances arranged around your evenings.' },
  { t: 'Health & beauty', d: 'Massage, yoga, personal trainers and spa rituals delivered to your terrace.' },
  { t: 'Reservations', d: 'The best table, the hardest-to-get beach club and the right time to arrive.' },
  { t: 'Household assistance', d: 'Top-level housekeeping, nannies, butlers and daily villa care.' },
  { t: 'Last-minute purchases', d: 'Forgot something? A forgotten charger or a dress for tonight, delivered.' },
  { t: 'Jet, helicopter & yacht', d: 'Seamless air, land and sea logistics, timed to the minute.' },
  { t: 'Expert sports guidance', d: 'Sailing, golf, cycling, tennis with pros who know the island.' },
  { t: 'World-class chefs', d: 'Private chefs and catering by some of the world’s top culinary talent.' },
];

export const tiers = [
  { price: 349, name: 'Car & Boat Concierge', desc: 'Rental cars, chauffeurs, airport transfers and boat charters through trusted local partners. Fast, reliable support for individual services.', items: ['Rental cars & chauffeurs', 'Airport transfers', 'Boat charters'] },
  { price: 849, name: 'Plus Concierge', desc: 'Core logistics plus priority access: restaurant reservations and key bookings that rely on local relationships.', items: ['Everything in Car & Boat', 'Priority restaurant bookings', 'Key experience reservations'], featured: false },
  { price: 1499, name: 'Premium Personal Concierge', desc: 'A dedicated concierge, available up to 12 hours a day from 8am to 8pm, managing planning, changes, bookings and coordination.', items: ['Dedicated concierge, 8am–8pm', 'Car, boat & jet coordination', 'Full in-stay assistance'], featured: true, per: '/ week' },
  { price: 849, name: 'Private Jet & Travel Planning', desc: 'Flight coordination and bespoke itinerary planning, so air, land and sea are aligned into one seamless journey.', items: ['Private jet coordination', 'Bespoke itineraries', 'Door-to-door logistics'] },
];

export const testimonials = [
  { q: 'Our holiday to the Seychelles organised by Insider Villas was absolutely faultless: the itinerary, the hotels, the recommendations, in fact simply everything. An absolute 5 star experience. Truly a trip to paradise.', a: 'Amelia V.', m: 'Seychelles · September 2025' },
  { q: 'Fantastic experience with Emilio and the Insider Villas team in Mallorca. The villa was exceptional, and they organised all our activities throughout the week. Would give them 6 stars if I could!', a: 'Anil S.', m: 'Mallorca · August 2025' },
  { q: 'Perfection down to every last detail! If you’re looking for a villa to rent or concierge services to enjoy your holidays even more, Insider Villas is the only address on the island!', a: 'Patric B.', m: 'Mallorca · February 2025' },
  { q: 'He made the impossible happen, organizing everything flawlessly, even on short notice. From reservations to personalized recommendations, everything was spot-on.', a: 'July 2025 guest', m: 'Mallorca · July 2025' },
  { q: 'Thank you for everything Oli, so much! From the planning of all the activities to the villa, which we loved. We look forward to working with you again for our family holidays!', a: 'Amanda G.', m: 'Villa La Mola, Port d’Andratx' },
];

export const areas = {
  Spain: ['Mallorca', 'Ibiza', 'Menorca', 'Formentera', 'Costa Brava', 'Andalucia', 'Canary Islands'],
  Portugal: ['Alentejo', 'Algarve', 'Douro Valley'],
  Italy: ['Tuscany', 'Capri', 'Sardinia', 'Sicily', 'Puglia', 'Umbria'],
  France: ['St Tropez', 'Courchevel', 'Megève', 'Paris', 'Les Alpilles'],
  Greece: ['Mykonos', 'Santorini', 'Paros', 'Crete', 'Milos'],
  Croatia: ['Hvar', 'Brač', 'Dubrovnik', 'Mali Lošinj'],
  Morocco: ['Marrakech', 'Ourika', 'Larache'],
  'Indian Ocean': ['Seychelles', 'Mauritius', 'Madagascar', 'Bali'],
  Caribbean: ['Anguilla', 'Necker Island', 'Moskito Island'],
  Alps: ['Kitzbühel', 'Lech', 'Verbier', 'Crans Montana'],
};
