import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Item } from '../lib/types';
import { TrendingUp, TrendingDown, DollarSign, Package } from 'lucide-react';

interface Stats {
  totalRevenue: number;
  totalExpense: number;
  totalProfit: number;
  totalShipments: number;
  profitMargin: number;
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalRevenue: 0,
    totalExpense: 0,
    totalProfit: 0,
    totalShipments: 0,
    profitMargin: 0
  });
  const [recentItems, setRecentItems] = useState<any[]>([]);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    const { data: items } = await supabase
      .from('items')
      .select(`
        *,
        work_order:work_orders(
          *,
          shipment:shipments(
            *,
            customer:customers(*)
          )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(10);

    if (items) {
      const totalRevenue = items.reduce((sum, item) =>
        item.type === 'revenue' ? sum + Number(item.amount) : sum, 0);
      const totalExpense = items.reduce((sum, item) =>
        item.type === 'expense' ? sum + Number(item.amount) : sum, 0);
      const totalProfit = totalRevenue - totalExpense;
      const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

      setStats({
        totalRevenue,
        totalExpense,
        totalProfit,
        totalShipments: 0,
        profitMargin
      });

      setRecentItems(items);
    }

    const { count } = await supabase
      .from('shipments')
      .select('*', { count: 'exact', head: true });

    setStats(prev => ({ ...prev, totalShipments: count || 0 }));
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  };

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="text-green-600 bg-green-200 p-3 rounded-full">
              <TrendingUp size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-800">
            {formatCurrency(stats.totalRevenue)}
          </div>
          <div className="text-sm text-gray-600 mt-1">Tổng doanh thu</div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="text-red-600 bg-red-200 p-3 rounded-full">
              <TrendingDown size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-800">
            {formatCurrency(stats.totalExpense)}
          </div>
          <div className="text-sm text-gray-600 mt-1">Tổng chi phí</div>
        </div>

        <div className={`bg-gradient-to-br ${stats.totalProfit >= 0 ? 'from-blue-50 to-blue-100' : 'from-orange-50 to-orange-100'} rounded-lg shadow p-6`}>
          <div className="flex items-center justify-between mb-2">
            <div className={`${stats.totalProfit >= 0 ? 'text-blue-600 bg-blue-200' : 'text-orange-600 bg-orange-200'} p-3 rounded-full`}>
              <DollarSign size={24} />
            </div>
          </div>
          <div className={`text-2xl font-bold ${stats.totalProfit >= 0 ? 'text-blue-900' : 'text-orange-900'}`}>
            {formatCurrency(stats.totalProfit)}
          </div>
          <div className="text-sm text-gray-600 mt-1">
            Lãi/Lỗ ({stats.profitMargin.toFixed(1)}%)
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-2">
            <div className="text-purple-600 bg-purple-200 p-3 rounded-full">
              <Package size={24} />
            </div>
          </div>
          <div className="text-2xl font-bold text-gray-800">
            {stats.totalShipments}
          </div>
          <div className="text-sm text-gray-600 mt-1">Tổng số lô hàng</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">Giao dịch gần đây</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Mô tả
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Lô hàng
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Khách hàng
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Loại
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Số tiền
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {recentItems.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm text-gray-900">
                    {item.description}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {item.work_order?.shipment?.shipment_number || '-'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {item.work_order?.shipment?.customer?.name || '-'}
                  </td>
                  <td className="px-6 py-4 text-sm text-center">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      item.type === 'expense' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                    }`}>
                      {item.type === 'expense' ? 'Chi phí' : 'Doanh thu'}
                    </span>
                  </td>
                  <td className={`px-6 py-4 text-sm text-right font-medium ${
                    item.type === 'expense' ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {formatCurrency(Number(item.amount))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
