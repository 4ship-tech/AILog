import { useState } from 'react';
import { LayoutDashboard, Package, Users, Settings, Receipt, Briefcase } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ShipmentManagement } from './components/ShipmentManagement';
import { CustomerManagement } from './components/CustomerManagement';
import { DebtManagement } from './components/DebtManagement';
import { PartnerManagement } from './components/PartnerManagement';

type Page = 'dashboard' | 'shipments' | 'customers' | 'partners' | 'debt' | 'settings';

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');

  const navigation = [
    { id: 'dashboard' as Page, name: 'Dashboard', icon: LayoutDashboard },
    { id: 'shipments' as Page, name: 'Lô hàng', icon: Package },
    { id: 'customers' as Page, name: 'Khách hàng', icon: Users },
    { id: 'partners' as Page, name: 'Đối tác', icon: Briefcase },
    { id: 'debt' as Page, name: 'Công nợ', icon: Receipt },
  ];

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'shipments':
        return <ShipmentManagement />;
      case 'customers':
        return <CustomerManagement />;
      case 'partners':
        return <PartnerManagement />;
      case 'debt':
        return <DebtManagement />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="w-64 bg-white shadow-lg">
        <div className="p-6 border-b border-gray-200">
          <h1 className="text-2xl font-bold text-blue-600">4SHIP</h1>
          <p className="text-sm text-gray-500 mt-1">Quản lý Dịch Vụ Logistic</p>
        </div>

        <nav className="p-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentPage(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg mb-2 transition ${
                  currentPage === item.id
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon size={20} />
                <span className="font-medium">{item.name}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 overflow-auto">
        {renderPage()}
      </main>
    </div>
  );
}

export default App;
