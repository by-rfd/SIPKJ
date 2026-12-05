/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AdminLayout } from './components/AdminLayout';
import { DashboardPage } from './pages/DashboardPage';
import { DriverSuratJalanPage } from './pages/DriverSuratJalanPage';
import { JadwalMenuPage } from './pages/JadwalMenuPage';
import { LimbahPage } from './pages/LimbahPage';
import { PembuatanSuratPage } from './pages/PembuatanSuratPage';
import { PenerimaManfaatPage } from './pages/PenerimaManfaatPage';
import { PenerimaanBarangPage } from './pages/PenerimaanBarangPage';
import { PengaturanPage } from './pages/PengaturanPage';
import { PicPage } from './pages/PicPage';
import { PopPage } from './pages/PopPage';
import { PusatLaporanPage } from './pages/PusatLaporanPage';
import { RelawanLimbahPage } from './pages/RelawanLimbahPage';
import { RelawanPenerimaanPage } from './pages/RelawanPenerimaanPage';
import { UploadBnbaPage } from './pages/UploadBnbaPage';
import { SipkjProvider } from './store/useSipkjStore';
import { AdminMenuKey } from './types/sipkj';

type RouteView = 'admin' | 'relawan-penerimaan' | 'relawan-limbah';

function resolveRouteFromHash(hash: string): RouteView {
  if (hash.startsWith('#/relawan/penerimaan-barang')) return 'relawan-penerimaan';
  if (hash.startsWith('#/relawan/limbah')) return 'relawan-limbah';
  return 'admin';
}

function SipkjRouter() {
  const [route, setRoute] = useState<RouteView>(() =>
    resolveRouteFromHash(typeof window !== 'undefined' ? window.location.hash : '')
  );
  const [activeMenu, setActiveMenu] = useState<AdminMenuKey>('dashboard');
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(resolveRouteFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateToVolunteer = (hash: '#/relawan/penerimaan-barang' | '#/relawan/limbah') => {
    window.location.hash = hash;
    setRoute(resolveRouteFromHash(hash));
  };

  const backToAdmin = () => {
    window.location.hash = '#/';
    setRoute('admin');
  };

  if (route === 'relawan-penerimaan') {
    return <RelawanPenerimaanPage onBackToAdmin={backToAdmin} />;
  }

  if (route === 'relawan-limbah') {
    return <RelawanLimbahPage onBackToAdmin={backToAdmin} />;
  }

  return (
    <AdminLayout
      activeMenu={activeMenu}
      onSelectMenu={setActiveMenu}
      onOpenVolunteerRoute={navigateToVolunteer}
      moreSheetOpen={moreSheetOpen}
      onMoreSheetOpenChange={setMoreSheetOpen}
      qrModalOpen={qrModalOpen}
      onQrModalOpenChange={setQrModalOpen}
    >
      {activeMenu === 'dashboard' && (
        <DashboardPage
          onNavigate={setActiveMenu}
          onOpenVolunteer={navigateToVolunteer}
          onOpenAllMenus={() => setMoreSheetOpen(true)}
          onOpenQrModal={() => setQrModalOpen(true)}
        />
      )}
      {activeMenu === 'penerima' && <PenerimaManfaatPage />}
      {activeMenu === 'pop' && <PopPage />}
      {activeMenu === 'driver' && <DriverSuratJalanPage />}
      {activeMenu === 'penerimaan-barang' && (
        <PenerimaanBarangPage onOpenVolunteer={navigateToVolunteer} />
      )}
      {activeMenu === 'limbah' && <LimbahPage onOpenVolunteer={navigateToVolunteer} />}
      {activeMenu === 'pic' && <PicPage />}
      {activeMenu === 'surat' && <PembuatanSuratPage />}
      {activeMenu === 'bnba' && <UploadBnbaPage />}
      {activeMenu === 'menu-harian' && <JadwalMenuPage />}
      {activeMenu === 'pusat-laporan' && <PusatLaporanPage />}
      {activeMenu === 'pengaturan' && <PengaturanPage onOpenVolunteer={navigateToVolunteer} />}
    </AdminLayout>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SipkjProvider>
        <SipkjRouter />
      </SipkjProvider>
    </MotionConfig>
  );
}
