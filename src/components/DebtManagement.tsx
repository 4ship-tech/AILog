import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Item, Shipment, WorkOrder, Customer, ItemLine, Partner } from '../lib/types';
import { X, AlertCircle, TrendingUp, TrendingDown, Edit2 } from 'lucide-react';

interface ItemWithRelations extends Item {
  work_order?: WorkOrder & {
    shipment?: Shipment & {
      customer?: Customer;
    };
  };
  lines?: ItemLine[];
  partner?: Partner;
}

export function DebtManagement() {
  const [items, setItems] = useState<ItemWithRelations[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isDebtModalOpen, setIsDebtModalOpen] = useState(false);
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [editingDebtItem, setEditingDebtItem] = useState<ItemWithRelations | null>(null);
  const [editingItem, setEditingItem] = useState<ItemWithRelations | null>(null);
  const [debtFormData, setDebtFormData] = useState({
    debt_paid_amount: 0,
    entrusted_payment: 0,
    debt_status: 'pending',
    debt_notes: '',
    payment_proof_file: null as File | null
  });
  const [itemFormData, setItemFormData] = useState({
    description: '',
    quantity: 1,
    unit: 'pcs',
    type: 'expense' as 'expense' | 'revenue',
    amount: 0,
    partner_id: '' as string | null
  });
  const [filterType, setFilterType] = useState<'all' | 'receivables' | 'payables'>('all');

  useEffect(() => {
    loadDebtData();
    loadPartners();
  }, []);

  const loadPartners = async () => {
    const { data, error } = await supabase
      .from('partners')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      console.error('Error loading partners:', error);
    } else {
      setPartners(data || []);
    }
  };

  const loadDebtData = async () => {
    const { data, error } = await supabase
      .from('items')
      .select(`
        *,
        work_order:work_orders(
          *,
          shipment:shipments(
            *,
            customer:customers(*)
          )
        ),
        lines:item_lines(*),
        partner:partners(*)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading debt data:', error);
    } else if (data) {
      setItems(data as ItemWithRelations[]);
    }
  };

  const calculateItemTotalsFromLines = (lines: ItemLine[]) => {
    return lines.reduce((acc, line) => {
      const lineTotal = line.quantity * line.unit_price;
      const lineWithVat = line.vat_included ? lineTotal : lineTotal * (1 + line.vat_percentage / 100);

      if (line.type === 'expense') {
        acc.expense += lineWithVat;
      } else {
        acc.revenue += lineWithVat;
      }
      return acc;
    }, { expense: 0, revenue: 0 });
  };

  const calculateDebtSummary = () => {
    return items.reduce((acc, item) => {
      const totals = item.lines && item.lines.length > 0
        ? calculateItemTotalsFromLines(item.lines)
        : item.type === 'expense'
          ? { expense: Number(item.amount), revenue: 0 }
          : { expense: 0, revenue: Number(item.amount) };

      const totalAmount = item.type === 'revenue' ? totals.revenue : totals.expense;
      const paidAmount = Number(item.debt_paid_amount || 0);
      const debtAmount = totalAmount - paidAmount;

      if (item.debt_status !== 'paid' && debtAmount > 0) {
        if (item.type === 'revenue') {
          acc.receivables += debtAmount;
          acc.receivableItems.push(item);
        } else {
          acc.payables += debtAmount;
          acc.payableItems.push(item);
        }
      }

      return acc;
    }, {
      receivables: 0,
      payables: 0,
      receivableItems: [] as ItemWithRelations[],
      payableItems: [] as ItemWithRelations[]
    });
  };

  const handleDebtUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDebtItem) return;

    let paymentProofUrl = editingDebtItem.payment_proof_url;

    // Upload file if provided
    if (debtFormData.payment_proof_file) {
      const fileExt = debtFormData.payment_proof_file.name.split('.').pop();
      const fileName = `${editingDebtItem.id}-${Date.now()}.${fileExt}`;
      const filePath = `payment-proofs/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('invoices')
        .upload(filePath, debtFormData.payment_proof_file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.error('Error uploading file:', uploadError);
        alert('Lỗi khi tải lên chứng từ. Vui lòng thử lại.');
        return;
      }

      paymentProofUrl = filePath;
    }

    const { error } = await supabase
      .from('items')
      .update({
        debt_paid_amount: debtFormData.debt_paid_amount,
        entrusted_payment: debtFormData.entrusted_payment,
        debt_status: debtFormData.debt_status,
        debt_notes: debtFormData.debt_notes,
        payment_proof_url: paymentProofUrl,
        debt_updated_at: new Date().toISOString()
      })
      .eq('id', editingDebtItem.id);

    if (error) {
      console.error('Error updating debt:', error);
      alert('Lỗi khi cập nhật công nợ. Vui lòng thử lại.');
    } else {
      setIsDebtModalOpen(false);
      setEditingDebtItem(null);
      setDebtFormData({
        debt_paid_amount: 0,
        entrusted_payment: 0,
        debt_status: 'pending',
        debt_notes: '',
        payment_proof_file: null
      });
      loadDebtData();
    }
  };

  const openDebtModal = (item: ItemWithRelations) => {
    setEditingDebtItem(item);
    setDebtFormData({
      debt_paid_amount: Number(item.debt_paid_amount || 0),
      entrusted_payment: Number(item.entrusted_payment || 0),
      debt_status: item.debt_status || 'pending',
      debt_notes: item.debt_notes || '',
      payment_proof_file: null
    });
    setIsDebtModalOpen(true);
  };

  const openEditItemModal = (item: ItemWithRelations) => {
    setEditingItem(item);
    setItemFormData({
      description: item.description || '',
      quantity: item.quantity || 1,
      unit: item.unit || 'pcs',
      type: item.type || 'expense',
      amount: Number(item.amount) || 0,
      partner_id: item.partner_id || null
    });
    setIsEditItemModalOpen(true);
  };

  const handleItemUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const { error } = await supabase
      .from('items')
      .update(itemFormData)
      .eq('id', editingItem.id);

    if (error) {
      console.error('Error updating item:', error);
    } else {
      setIsEditItemModalOpen(false);
      setEditingItem(null);
      setItemFormData({
        description: '',
        quantity: 1,
        unit: 'pcs',
        type: 'expense',
        amount: 0,
        partner_id: null
      });
      loadDebtData();
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  };

  const handleStatusChange = async (itemId: string, newStatus: string) => {
    const { error } = await supabase
      .from('items')
      .update({
        debt_status: newStatus,
        debt_updated_at: new Date().toISOString()
      })
      .eq('id', itemId);

    if (error) {
      console.error('Error updating status:', error);
    } else {
      loadDebtData();
    }
  };

  const getDebtStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; className: string }> = {
      pending: { label: 'Chưa thanh toán', className: 'bg-red-100 text-red-800' },
      partial: { label: 'Thanh toán 1 phần', className: 'bg-yellow-100 text-yellow-800' },
      paid: { label: 'Đã thanh toán', className: 'bg-green-100 text-green-800' }
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.className}`}>
        {config.label}
      </span>
    );
  };

  const debtSummary = calculateDebtSummary();
  const displayItems = filterType === 'all'
    ? [...debtSummary.receivableItems, ...debtSummary.payableItems]
    : filterType === 'receivables'
      ? debtSummary.receivableItems
      : debtSummary.payableItems;

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Quản lý Công nợ</h1>
        <p className="text-gray-600">Theo dõi và quản lý công nợ phải thu và phải trả</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg shadow-lg p-6 border border-orange-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-orange-200 p-3 rounded-full">
                <TrendingUp size={24} className="text-orange-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">Công nợ phải thu</h3>
                <p className="text-sm text-gray-600">{debtSummary.receivableItems.length} mục chưa thanh toán</p>
              </div>
            </div>
          </div>
          <div className="text-3xl font-bold text-orange-600">
            {formatCurrency(debtSummary.receivables)}
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg shadow-lg p-6 border border-red-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-red-200 p-3 rounded-full">
                <TrendingDown size={24} className="text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">Công nợ phải trả</h3>
                <p className="text-sm text-gray-600">{debtSummary.payableItems.length} mục chưa thanh toán</p>
              </div>
            </div>
          </div>
          <div className="text-3xl font-bold text-red-600">
            {formatCurrency(debtSummary.payables)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Chi tiết công nợ</h2>
            <div className="flex gap-2">
              <button
                onClick={() => setFilterType('all')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  filterType === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Tất cả ({displayItems.length})
              </button>
              <button
                onClick={() => setFilterType('receivables')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  filterType === 'receivables'
                    ? 'bg-orange-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Phải thu ({debtSummary.receivableItems.length})
              </button>
              <button
                onClick={() => setFilterType('payables')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  filterType === 'payables'
                    ? 'bg-red-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Phải trả ({debtSummary.payableItems.length})
              </button>
            </div>
          </div>
        </div>

        {displayItems.length === 0 ? (
          <div className="p-12 text-center">
            <AlertCircle size={48} className="mx-auto text-gray-400 mb-4" />
            <p className="text-gray-600 text-lg">Không có công nợ nào</p>
            <p className="text-gray-500 text-sm mt-2">Tất cả các khoản đã được thanh toán</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase">Lô hàng</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase">Khách hàng / Đối tác</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase">Mô tả</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase">Loại</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase">Tổng tiền</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase">Đã thanh toán</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase">Còn nợ</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase">Uy nhiệm chi</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase">Trạng thái</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {displayItems.map((item) => {
                  const totals = item.lines && item.lines.length > 0
                    ? calculateItemTotalsFromLines(item.lines)
                    : item.type === 'expense'
                      ? { expense: Number(item.amount), revenue: 0 }
                      : { expense: 0, revenue: Number(item.amount) };
                  const totalAmount = item.type === 'revenue' ? totals.revenue : totals.expense;
                  const paidAmount = Number(item.debt_paid_amount || 0);
                  const debtAmount = totalAmount - paidAmount;
                  const entrustedPayment = Number(item.entrusted_payment || 0);

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">
                          {item.work_order?.shipment?.shipment_number || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {item.type === 'revenue' ? (
                          <>
                            <div className="text-sm text-gray-900">
                              {item.work_order?.shipment?.customer?.name || 'N/A'}
                            </div>
                            <div className="text-xs text-gray-500">
                              {item.work_order?.shipment?.customer?.customer_code || ''}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-sm text-gray-900">
                              {item.partner?.name || '-'}
                            </div>
                            <div className="text-xs text-gray-500">
                              {item.partner?.partner_code || ''}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{item.description}</div>
                        <div className="text-xs text-gray-500">{item.work_order?.name || ''}</div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          item.type === 'revenue'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {item.type === 'revenue' ? 'Doanh thu' : 'Chi phí'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        {formatCurrency(totalAmount)}
                      </td>
                      <td className="px-6 py-4 text-right text-green-600 font-medium">
                        {formatCurrency(paidAmount)}
                      </td>
                      <td className="px-6 py-4 text-right font-bold">
                        <span className={item.type === 'revenue' ? 'text-orange-600' : 'text-red-600'}>
                          {formatCurrency(debtAmount)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-gray-900">
                        {entrustedPayment > 0 ? formatCurrency(entrustedPayment) : '-'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <select
                          value={item.debt_status || 'pending'}
                          onChange={(e) => handleStatusChange(item.id, e.target.value)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border-0 cursor-pointer focus:ring-2 focus:ring-offset-1 ${
                            item.debt_status === 'paid'
                              ? 'bg-green-100 text-green-800 focus:ring-green-500'
                              : item.debt_status === 'partial'
                              ? 'bg-yellow-100 text-yellow-800 focus:ring-yellow-500'
                              : 'bg-red-100 text-red-800 focus:ring-red-500'
                          }`}
                        >
                          <option value="pending">Chưa thanh toán</option>
                          <option value="partial">Thanh toán 1 phần</option>
                          <option value="paid">Đã thanh toán</option>
                        </select>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openEditItemModal(item)}
                            className="text-gray-600 hover:text-gray-800"
                            title="Chỉnh sửa item"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button
                            onClick={() => openDebtModal(item)}
                            className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition"
                          >
                            Cập nhật công nợ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isDebtModalOpen && editingDebtItem && (() => {
        const totals = editingDebtItem.lines && editingDebtItem.lines.length > 0
          ? calculateItemTotalsFromLines(editingDebtItem.lines)
          : editingDebtItem.type === 'expense'
            ? { expense: Number(editingDebtItem.amount), revenue: 0 }
            : { expense: 0, revenue: Number(editingDebtItem.amount) };
        const totalAmount = editingDebtItem.type === 'revenue' ? totals.revenue : totals.expense;

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-800">
                  Cập nhật công nợ
                </h2>
                <button onClick={() => setIsDebtModalOpen(false)}>
                  <X size={24} className="text-gray-500 hover:text-gray-700" />
                </button>
              </div>

              <form onSubmit={handleDebtUpdate} className="space-y-4">
                <div className="bg-gray-50 rounded-lg p-4 mb-4">
                  <h3 className="font-semibold text-gray-800 mb-2">Thông tin mục</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Lô hàng:</span>
                      <span className="font-medium">{editingDebtItem.work_order?.shipment?.shipment_number || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Khách hàng:</span>
                      <span className="font-medium">{editingDebtItem.work_order?.shipment?.customer?.name || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Mô tả:</span>
                      <span className="font-medium">{editingDebtItem.description}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Loại:</span>
                      <span className={`font-medium ${editingDebtItem.type === 'revenue' ? 'text-green-600' : 'text-red-600'}`}>
                        {editingDebtItem.type === 'revenue' ? 'Doanh thu' : 'Chi phí'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tổng tiền:</span>
                      <span className="font-bold text-lg">{formatCurrency(totalAmount)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Số tiền đã thanh toán *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    max={totalAmount}
                    step="0.01"
                    value={debtFormData.debt_paid_amount}
                    onChange={(e) => {
                      const paidAmount = Number(e.target.value);
                      setDebtFormData({
                        ...debtFormData,
                        debt_paid_amount: paidAmount,
                        debt_status: paidAmount === 0 ? 'pending' : paidAmount >= totalAmount ? 'paid' : 'partial'
                      });
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    Còn nợ: {formatCurrency(totalAmount - debtFormData.debt_paid_amount)}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Uy nhiệm chi
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={debtFormData.entrusted_payment}
                    onChange={(e) => setDebtFormData({ ...debtFormData, entrusted_payment: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    Số tiền ủy nhiệm chi cho bên thứ ba
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Trạng thái *
                  </label>
                  <select
                    required
                    value={debtFormData.debt_status}
                    onChange={(e) => setDebtFormData({ ...debtFormData, debt_status: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="pending">Chưa thanh toán</option>
                    <option value="partial">Thanh toán 1 phần</option>
                    <option value="paid">Đã thanh toán</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ghi chú
                  </label>
                  <textarea
                    rows={3}
                    value={debtFormData.debt_notes}
                    onChange={(e) => setDebtFormData({ ...debtFormData, debt_notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Thêm ghi chú về việc thanh toán..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Chứng từ thanh toán *
                  </label>
                  <input
                    type="file"
                    required={!editingDebtItem.payment_proof_url}
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setDebtFormData({ ...debtFormData, payment_proof_file: file });
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    {editingDebtItem.payment_proof_url ? (
                      <span className="text-green-600">Đã có chứng từ. Tải lên file mới để thay thế.</span>
                    ) : (
                      <span>Hỗ trợ: Ảnh (JPG, PNG) hoặc PDF. Tối đa 5MB.</span>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-4 border-t">
                  <button
                    type="button"
                    onClick={() => setIsDebtModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                  >
                    Cập nhật
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {isEditItemModalOpen && editingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-800">
                Chỉnh sửa Item
              </h2>
              <button onClick={() => setIsEditItemModalOpen(false)}>
                <X size={24} className="text-gray-500 hover:text-gray-700" />
              </button>
            </div>

            <form onSubmit={handleItemUpdate} className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4 mb-4">
                <h3 className="font-semibold text-gray-800 mb-2">Thông tin lô hàng</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Lô hàng:</span>
                    <span className="font-medium">{editingItem.work_order?.shipment?.shipment_number || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Khách hàng:</span>
                    <span className="font-medium">{editingItem.work_order?.shipment?.customer?.name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Work Order:</span>
                    <span className="font-medium">{editingItem.work_order?.name || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Loại *
                </label>
                <select
                  required
                  value={itemFormData.type}
                  onChange={(e) => setItemFormData({ ...itemFormData, type: e.target.value as 'expense' | 'revenue' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="expense">Chi phí</option>
                  <option value="revenue">Doanh thu</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mô tả *
                </label>
                <input
                  type="text"
                  required
                  value={itemFormData.description}
                  onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Số lượng *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={itemFormData.quantity}
                    onChange={(e) => setItemFormData({ ...itemFormData, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Đơn vị *
                  </label>
                  <input
                    type="text"
                    required
                    value={itemFormData.unit}
                    onChange={(e) => setItemFormData({ ...itemFormData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Số tiền *
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={itemFormData.amount}
                  onChange={(e) => setItemFormData({ ...itemFormData, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {itemFormData.type === 'expense' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Đối tác (cho chi phí)
                  </label>
                  <select
                    value={itemFormData.partner_id || ''}
                    onChange={(e) => setItemFormData({ ...itemFormData, partner_id: e.target.value || null })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Chọn đối tác --</option>
                    {partners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name} ({partner.partner_code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsEditItemModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Cập nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
