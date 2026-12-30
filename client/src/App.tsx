import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/AppLayout.tsx';
import { Protected } from './lib/auth.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { Landing } from './pages/Landing.tsx';
import { Help, HelpArticle } from './pages/Help.tsx';
import { NewTicket } from './pages/NewTicket.tsx';
import { NotFound } from './pages/NotFound.tsx';
import { Tickets } from './pages/Tickets.tsx';

// These pages download only when someone opens them, so the home page starts faster
const Reports = lazy(() => import('./pages/Reports.tsx').then((m) => ({ default: m.Reports })));
const Articles = lazy(() => import('./pages/Articles.tsx').then((m) => ({ default: m.Articles })));
const People = lazy(() => import('./pages/People.tsx').then((m) => ({ default: m.People })));
const TicketDetail = lazy(() => import('./pages/TicketDetail.tsx').then((m) => ({ default: m.TicketDetail })));

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/help" element={<Help />} />
      <Route path="/help/:id" element={<HelpArticle />} />
      <Route path="/app" element={<Protected><AppLayout /></Protected>}>
        <Route index element={<Navigate to="tickets" replace />} />
        <Route path="tickets" element={<Tickets />} />
        <Route path="tickets/:id" element={<TicketDetail />} />
        <Route path="new" element={<Protected roles={['customer']}><NewTicket /></Protected>} />
        <Route path="reports" element={<Protected roles={['agent', 'admin']}><Reports /></Protected>} />
        <Route path="articles" element={<Protected roles={['agent', 'admin']}><Articles /></Protected>} />
        <Route path="people" element={<Protected roles={['admin']}><People /></Protected>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
