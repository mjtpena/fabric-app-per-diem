import { BookOpen, CalendarRange, FileSpreadsheet, Globe2, Info, ShieldCheck, Stamp } from 'lucide-react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <BookOpen key="passport" className="h-4 w-4" />,
  <Stamp key="stamp" className="h-4 w-4" />,
  <ShieldCheck key="customs" className="h-4 w-4" />,
  <Globe2 key="rates" className="h-4 w-4" />,
  <CalendarRange key="itinerary" className="h-4 w-4" />,
  <FileSpreadsheet key="claim" className="h-4 w-4" />,
  <Info key="about" className="h-4 w-4" />,
];

mountApp(
  {
    ...config,
    nav: config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] })),
  },
  <App />,
);
