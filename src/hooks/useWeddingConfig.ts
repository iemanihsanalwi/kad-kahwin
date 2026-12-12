import { useEffect, useState } from 'react';
import type { WeddingConfig } from '../types/config';

const DEFAULT_CONFIG: WeddingConfig = {
  siteUrl: 'https://majlisalya.iemanalya.com',
  couple: {
    shortName1: 'Alya',
    shortName2: 'Ieman',
    fullName1: 'Alya Athirah Binti Aziz',
    fullName2: 'Ieman Ihsan Bin Alwi',
  },
  hosts: {
    parent1: 'Aziz Bin Jamiran',
    parent2: 'Poniah Binti Selamat',
    relationship: 'puteri',
  },
  event: {
    title: 'Walimatul Urus',
    frontDay: 'Sabtu',
    frontDate: '20 Mac 2027',
    backDate: 'Sabtu, 20 Mac 2027',
    backTime: '11:30 am - 4:00 pm',
    venueName: 'Dataran Pachitan',
    venueAddress: 'N151, Kampung Pachitan, 71960 Port Dickson, Negeri Sembilan, Malaysia',
    locationUrl: 'https://maps.app.goo.gl/aXYJXKk8gvvWNszP7',
    wazeUrl: 'https://waze.com/ul?q=Dataran%20Pachitan%20Port%20Dickson&navigate=yes',
    googleMapsEmbedUrl: 'https://www.google.com/maps?q=Dataran+Pachitan+Port+Dickson&output=embed',
  },
  quote: {
    text: '“Dan kami ciptakan kamu berpasang‑pasangan”',
    ref: "Surah An-Naba' (78:8)",
  },
  blessings: {
    doa: "Ya Allah Ya Rahman Ya Rahim, berkatilah majlis perkahwinan ini, limpahkanlah barakah dan rahmat kepada kedua mempelai, kurniakanlah mereka zuriat yang soleh dan solehah serta kekalkanlah jodoh mereka hingga ke Jannah. Amin Ya Rabbal 'Alamin.",
  },
  schedule: [
    {
      time: '11:30 am - 4:00 pm',
      title: 'Jamuan Makan',
      note: 'Kehadiran tetamu dan jamuan makan tengah hari',
    },
    {
      time: '1:30 pm',
      title: 'Ketibaan Pengantin',
      note: 'Perarakan masuk dan sesi bergambar bersama keluarga',
    },
  ],
  dressCode: {
    note: 'Pakaian Sopan & Tradisional',
    swatches: [
      { name: 'Plum', hex: '#6D1D46' },
      { name: 'Zaitun', hex: '#3D4A26' },
      { name: 'Putih Gading', hex: '#FAF9F7' },
      { name: 'Kelabu Batu', hex: '#D4CFC7' },
    ],
  },
  contacts: [
    { name: 'Aziz', phone: '010-433 0520', whatsapp: '60104330520' },
    { name: 'Afiq', phone: '014-694 5188', whatsapp: '60146945188' },
    { name: 'Anis', phone: '011-2643 2709', whatsapp: '601126432709' },
  ],
  salamKaut: {
    bankName: 'Bank Islam',
    accountNumber: '05049020373437',
    accountHolder: 'Alya Athirah Binti Aziz',
  },
  wishlist: [
    {
      title: 'Set Pinggan Mangkuk Seramik',
      category: 'Dapur & Hidangan',
      note: 'Warna putih gading atau seramik neutral',
    },
    {
      title: 'Periuk Nasi & Pengukus Elektrik',
      category: 'Peralatan Dapur',
      note: 'Kapasiti 1.8L untuk kegunaan harian',
    },
    {
      title: 'Set Cadar & Selimut Kapas',
      category: 'Bilik Tidur',
      note: 'Saiz Ratu, warna krim, zaitun lembut atau putih',
    },
    {
      title: 'Sejadah & Telekung Hantaran',
      category: 'Ibadah',
      note: 'Kain kapas lembut dan selesa',
    },
  ],
  admin: {
    pin: '037172',
  },
};

export function useWeddingConfig(): WeddingConfig {
  const [config, setConfig] = useState<WeddingConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    let active = true;
    fetch('/wedding.config.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<WeddingConfig>;
      })
      .then((data) => {
        if (active && data?.couple) {
          setConfig(data);
        }
      })
      .catch(() => {
        // Retain local fallback config cleanly when offline
      });

    return () => {
      active = false;
    };
  }, []);

  return config;
}
