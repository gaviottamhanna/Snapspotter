import type { Creator, Photographer, Studio } from '../types';
import { REGION_CENTERS } from './regionCenters';

/**
 * DEV ONLY: made-up pros and creators so screens are not empty while developing.
 * Loaded only when __DEV__ is true (see mock.ts); never in release builds or the seed.
 * They have no photos: no stock pictures, no strangers' faces.
 */
export const DEMO_PHOTOGRAPHERS: Photographer[] = [
  {
    id: 'ph2',
    name: 'Rami Haddad',
    avatar: '',
    bio: 'Wedding storyteller. 200+ weddings across Lebanon.',
    regions: ['Byblos', 'Batroun', 'Jounieh'],
    specialties: ['Wedding', 'Events'],
    portfolio: [],
    startingPrice: 1200,
    packages: [{ name: 'Full wedding day', price: 1800, duration: '10 hours', includes: '600 photos, album' }],
    coords: REGION_CENTERS.Byblos,
  },
  {
    id: 'ph3',
    name: 'Maya Khoury',
    avatar: '',
    bio: 'Gentle newborn and family sessions at home or in my Zahle studio.',
    regions: ['Bekaa', 'Zahle', 'Rashaya'],
    specialties: ['Newborn', 'Family'],
    portfolio: [],
    startingPrice: 120,
    packages: [
      { name: 'Newborn session', price: 180, duration: '3 hours', includes: '20 edited photos, props' },
      { name: 'Family outdoor', price: 120, duration: '1 hour', includes: '25 edited photos' },
    ],
    coords: REGION_CENTERS.Zahle,
  },
  {
    id: 'ph4',
    name: 'Karim Saad',
    avatar: '',
    bio: 'Food and product photographer for restaurants and brands.',
    regions: ['Beirut', 'Saida'],
    specialties: ['Food', 'Product'],
    portfolio: [],
    startingPrice: null,
    packages: [],
    coords: REGION_CENTERS.Saida,
  },
  {
    id: 'ph5',
    name: 'Nour El Hajj',
    avatar: '',
    bio: 'Natural light portraits and maternity in the north.',
    regions: ['Tripoli', 'Batroun'],
    specialties: ['Portrait', 'Family', 'Newborn'],
    portfolio: [],
    startingPrice: 100,
    packages: [],
    coords: REGION_CENTERS.Tripoli,
  },
];

export const DEMO_STUDIOS: Studio[] = [
  {
    id: 's2',
    name: 'Light Room Jounieh',
    address: 'Main road, Kaslik',
    region: 'Jounieh',
    images: [],
    equipment: ['Godox AD600 x2', 'LED panels', 'Wind machine'],
    backdrops: ['White', 'Grey', 'Pink'],
    hours: 'Daily 10:00 – 22:00',
    offersRental: true,
    offersSessions: false,
    rentalPricePerHour: 30,
    sessionPrice: null,
    coords: { latitude: 33.9786, longitude: 35.6155 },
  },
  {
    id: 's3',
    name: 'Bekaa Little Ones Studio',
    address: 'Boulevard, Zahle',
    region: 'Zahle',
    images: [],
    equipment: ['Newborn props', 'Heated posing bed', 'Continuous lights'],
    backdrops: ['Cream', 'Pastel blue', 'Floral'],
    hours: 'Tue–Sun 10:00 – 18:00',
    offersRental: false,
    offersSessions: true,
    rentalPricePerHour: null,
    sessionPrice: 180,
    photographerId: 'ph3',
    coords: { latitude: 33.849, longitude: 35.905 },
  },
];

export const DEMO_CREATORS: Creator[] = [
  {
    id: 'c1',
    name: 'Lea Mansour',
    avatar: '',
    region: 'Beirut',
    contentTypes: ['Fashion', 'Lifestyle'],
    instagram: '@lea.wears',
    tiktok: '@leawears',
    samples: [],
    bio: 'Beirut fashion & lifestyle. 85k on Instagram.',
    openToCollab: true,
  },
  {
    id: 'c2',
    name: 'Hadi Eats',
    avatar: '',
    region: 'Metn',
    contentTypes: ['Food', 'Travel'],
    instagram: '@hadieats',
    samples: [],
    bio: 'Reviewing every manousheh in Lebanon.',
    openToCollab: true,
  },
  {
    id: 'c3',
    name: 'Yara Fit',
    avatar: '',
    region: 'Batroun',
    contentTypes: ['Fitness', 'Lifestyle'],
    tiktok: '@yarafit',
    samples: [],
    bio: 'Beach workouts and healthy living on the coast.',
    openToCollab: true,
  },
];
