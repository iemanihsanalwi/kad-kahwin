export interface WeddingContact {
  name: string;
  phone: string;
  whatsapp: string;
}

export interface ScheduleItem {
  time: string;
  title: string;
  note: string;
}

export interface ColorSwatch {
  name: string;
  hex: string;
}

export interface WishlistItem {
  title: string;
  category: string;
  note: string;
}

export interface WeddingConfig {
  siteUrl: string;
  couple: {
    shortName1: string;
    shortName2: string;
    fullName1: string;
    fullName2: string;
  };
  hosts: {
    parent1: string;
    parent2: string;
    relationship: string;
  };
  event: {
    title: string;
    frontDay: string;
    frontDate: string;
    backDate: string;
    backTime: string;
    venueName: string;
    venueAddress: string;
    locationUrl: string;
    wazeUrl: string;
    googleMapsEmbedUrl: string;
  };
  quote: {
    text: string;
    ref: string;
  };
  blessings: {
    doa: string;
  };
  schedule: ScheduleItem[];
  dressCode: {
    note: string;
    swatches: ColorSwatch[];
  };
  contacts: WeddingContact[];
  salamKaut: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
  };
  wishlist: WishlistItem[];
  admin: {
    pin: string;
  };
}
