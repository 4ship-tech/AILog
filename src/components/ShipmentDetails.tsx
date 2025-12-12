import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Shipment, Customer, WorkOrder, Item, Invoice, ItemLine, Partner } from '../lib/types';
import { ArrowLeft, Plus, Edit2, Trash2, X, Eye, ChevronDown, ChevronRight, AlertTriangle } from 'lucide-react';

interface ShipmentDetailsProps {
  shipmentId: string;
  onBack: () => void;
}

export function ShipmentDetails({ shipmentId, onBack }: ShipmentDetailsProps) {
  const [shipment, setShipment] = useState<(Shipment & { customer?: Customer }) | null>(null);
  const [workOrders, setWorkOrders] = useState<(WorkOrder & { items?: (Item & { invoices?: Invoice[]; lines?: ItemLine[] })[] })[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [isWOModalOpen, setIsWOModalOpen] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isViewingItem, setIsViewingItem] = useState(false);
  const [isLineModalOpen, setIsLineModalOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [editingWO, setEditingWO] = useState<WorkOrder | null>(null);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editingLine, setEditingLine] = useState<ItemLine | null>(null);
  const [selectedWOId, setSelectedWOId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [expandedWO, setExpandedWO] = useState<string | null>(null);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<string>('pending');
  const [isFinancialDetailOpen, setIsFinancialDetailOpen] = useState(false);
  const [woFormData, setWOFormData] = useState({
    name: '',
    description: ''
  });
  const [itemFormData, setItemFormData] = useState({
    description: '',
    quantity: 1,
    unit: 'pcs',
    type: 'expense' as 'expense' | 'revenue',
    amount: 0,
    has_invoice: false,
    status: 'pending',
    partner_id: '' as string | null
  });
  const [lineFormData, setLineFormData] = useState({
    description: '',
    quantity: 1,
    unit_price: 0,
    type: 'expense' as 'expense' | 'revenue',
    vat_included: false,
    vat_percentage: 0
  });
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [existingInvoice, setExistingInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    loadShipmentData();
    loadPartners();
  }, [shipmentId]);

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

  const loadShipmentData = async () => {
    const { data: shipmentData, error: shipmentError } = await supabase
      .from('shipments')
      .select('*, customer:customers(*)')
      .eq('id', shipmentId)
      .single();

    if (shipmentError) {
      console.error('Error loading shipment:', shipmentError);
    } else {
      setShipment(shipmentData);
    }

    const { data: woData, error: woError } = await supabase
      .from('work_orders')
      .select('*')
      .eq('shipment_id', shipmentId)
      .order('created_at', { ascending: false });

    if (woError) {
      console.error('Error loading work orders:', woError);
      return;
    }

    const workOrdersWithItems = await Promise.all(
      (woData || []).map(async (wo) => {
        const { data: itemsData } = await supabase
          .from('items')
          .select('*')
          .eq('work_order_id', wo.id);

        const itemsWithDetails = await Promise.all(
          (itemsData || []).map(async (item) => {
            const [{ data: invoicesData }, { data: linesData }] = await Promise.all([
              supabase.from('invoices').select('*').eq('item_id', item.id),
              supabase.from('item_lines').select('*').eq('item_id', item.id).order('created_at', { ascending: true })
            ]);

            return { ...item, invoices: invoicesData || [], lines: linesData || [] };
          })
        );

        return { ...wo, items: itemsWithDetails };
      })
    );

    setWorkOrders(workOrdersWithItems);
  };

  const generateWorkOrderNumber = async () => {
    const today = new Date();
    const dateStr = today.toISOString().split('T')[0].replace(/-/g, '');
    const prefix = `CIVA-${dateStr}`;

    const { data: existingOrders } = await supabase
      .from('work_orders')
      .select('order_number')
      .like('order_number', `${prefix}%`)
      .order('order_number', { ascending: false })
      .limit(1);

    let sequence = 1;
    if (existingOrders && existingOrders.length > 0) {
      const lastNumber = existingOrders[0].order_number;
      const lastSequence = parseInt(lastNumber.split('-')[2]);
      sequence = lastSequence + 1;
    }

    return `${prefix}-${sequence.toString().padStart(3, '0')}`;
  };

  const handleWOSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingWO) {
      const { error } = await supabase
        .from('work_orders')
        .update({ name: woFormData.name, description: woFormData.description })
        .eq('id', editingWO.id);

      if (error) console.error('Error updating work order:', error);
    } else {
      const orderNumber = await generateWorkOrderNumber();
      const { error } = await supabase
        .from('work_orders')
        .insert([{ order_number: orderNumber, name: woFormData.name, description: woFormData.description, shipment_id: shipmentId }]);

      if (error) console.error('Error creating work order:', error);
    }

    setIsWOModalOpen(false);
    setEditingWO(null);
    setWOFormData({ name: '', description: '' });
    loadShipmentData();
  };

  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedWOId) return;

    let itemId = editingItem?.id;

    if (editingItem) {
      const { error } = await supabase
        .from('items')
        .update(itemFormData)
        .eq('id', editingItem.id);

      if (error) console.error('Error updating item:', error);
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('items')
        .insert([{ ...itemFormData, work_order_id: selectedWOId, created_by: user?.id }])
        .select()
        .single();

      if (error) {
        console.error('Error creating item:', error);
        return;
      }
      itemId = data.id;
    }

    if (itemFormData.has_invoice && itemId && invoiceFile) {
      const invoiceType = itemFormData.type === 'expense' ? 'input' : 'output';
      const filePath = `invoices/${itemId}/${invoiceType}_${Date.now()}_${invoiceFile.name}`;
      const { error: uploadError } = await supabase.storage
        .from('invoices')
        .upload(filePath, invoiceFile);

      if (!uploadError) {
        await supabase.from('invoices').insert({
          item_id: itemId,
          file_path: filePath,
          file_name: invoiceFile.name,
          invoice_type: invoiceType
        });
      }
    }

    setIsItemModalOpen(false);
    setEditingItem(null);
    setItemFormData({
      description: '',
      quantity: 1,
      unit: 'pcs',
      type: 'expense' as 'expense' | 'revenue',
      amount: 0,
      has_invoice: false,
      status: 'pending',
      partner_id: null
    });
    setInvoiceFile(null);
    setExistingInvoice(null);
    loadShipmentData();
  };

  const handleDeleteWO = async (id: string) => {
    if (confirm('Bạn có chắc muốn xóa work order này?')) {
      const { error } = await supabase
        .from('work_orders')
        .delete()
        .eq('id', id);

      if (error) console.error('Error deleting work order:', error);
      else loadShipmentData();
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (confirm('Bạn có chắc muốn xóa item này?')) {
      const { error } = await supabase
        .from('items')
        .delete()
        .eq('id', id);

      if (error) console.error('Error deleting item:', error);
      else loadShipmentData();
    }
  };

  const handleLineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedItemId) return;

    if (editingLine) {
      const { error } = await supabase
        .from('item_lines')
        .update(lineFormData)
        .eq('id', editingLine.id);

      if (error) console.error('Error updating line:', error);
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('item_lines')
        .insert([{ ...lineFormData, item_id: selectedItemId, created_by: user?.id }]);

      if (error) console.error('Error creating line:', error);
    }

    setIsLineModalOpen(false);
    setEditingLine(null);
    setLineFormData({
      description: '',
      quantity: 1,
      unit_price: 0,
      type: 'expense',
      vat_included: false,
      vat_percentage: 0
    });
    loadShipmentData();
  };

  const handleDeleteLine = async (id: string) => {
    if (confirm('Bạn có chắc muốn xóa dòng này?')) {
      const { error } = await supabase
        .from('item_lines')
        .delete()
        .eq('id', id);

      if (error) console.error('Error deleting line:', error);
      else loadShipmentData();
    }
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    const { error } = await supabase
      .from('shipments')
      .update({ status: newStatus })
      .eq('id', shipmentId);

    if (error) {
      console.error('Error updating status:', error);
    } else {
      setIsStatusModalOpen(false);
      loadShipmentData();
    }
  };

  const calculateLineTotal = (line: ItemLine) => {
    const subtotal = Number(line.quantity) * Number(line.unit_price);
    const vatAmount = line.vat_included ? subtotal * (Number(line.vat_percentage) / 100) : 0;
    return subtotal + vatAmount;
  };

  const calculateItemTotalsFromLines = (lines: ItemLine[]) => {
    return lines.reduce((acc, line) => {
      const total = calculateLineTotal(line);
      if (line.type === 'expense') {
        acc.expense += total;
      } else {
        acc.revenue += total;
      }
      return acc;
    }, { expense: 0, revenue: 0 });
  };

  const calculateWOTotal = (items: (Item & { lines?: ItemLine[] })[]) => {
    return items.reduce((acc, item) => {
      const totals = item.lines && item.lines.length > 0
        ? calculateItemTotalsFromLines(item.lines)
        : item.type === 'expense'
          ? { expense: Number(item.amount), revenue: 0 }
          : { expense: 0, revenue: Number(item.amount) };

      return {
        expense: acc.expense + totals.expense,
        revenue: acc.revenue + totals.revenue
      };
    }, { expense: 0, revenue: 0 });
  };

  const calculateShipmentFinancials = () => {
    const allItems = workOrders.flatMap(wo => wo.items || []);

    return allItems.reduce((acc, item) => {
      const totals = item.lines && item.lines.length > 0
        ? calculateItemTotalsFromLines(item.lines)
        : item.type === 'expense'
          ? { expense: Number(item.amount), revenue: 0 }
          : { expense: 0, revenue: Number(item.amount) };

      if (item.type === 'revenue') {
        if (item.has_invoice) {
          acc.revenueWithInvoice += totals.revenue;
        } else {
          acc.revenueWithoutInvoice += totals.revenue;
        }
      } else {
        if (item.has_invoice) {
          acc.expenseWithInvoice += totals.expense;
        } else {
          acc.expenseWithoutInvoice += totals.expense;
        }
      }

      return acc;
    }, {
      revenueWithInvoice: 0,
      revenueWithoutInvoice: 0,
      expenseWithInvoice: 0,
      expenseWithoutInvoice: 0
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(amount);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; className: string }> = {
      pending: { label: 'Chờ xử lý', className: 'bg-yellow-100 text-yellow-800' },
      in_progress: { label: 'Đang thực hiện', className: 'bg-blue-100 text-blue-800' },
      completed: { label: 'Hoàn thành', className: 'bg-green-100 text-green-800' },
      cancelled: { label: 'Đã hủy', className: 'bg-red-100 text-red-800' }
    };
    const config = statusConfig[status] || statusConfig.pending;
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${config.className}`}>
        {config.label}
      </span>
    );
  };

  if (!shipment) return <div>Đang tải...</div>;

  return (
    <div className="p-6">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 mb-6"
      >
        <ArrowLeft size={20} />
        Quay lại
      </button>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <h1 className="text-2xl font-bold text-gray-800">
            Lô hàng: {shipment.shipment_number}
          </h1>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm mb-6">
          <div>
            <span className="text-gray-500">Khách hàng:</span>{' '}
            <span className="font-medium">{shipment.customer?.name}</span>
          </div>
          <div>
            <label className="text-gray-500 block mb-1">Trạng thái:</label>
            <select
              value={shipment.status}
              onChange={async (e) => {
                const newStatusValue = e.target.value;
                const { error } = await supabase
                  .from('shipments')
                  .update({ status: newStatusValue })
                  .eq('id', shipmentId);

                if (error) {
                  console.error('Error updating status:', error);
                  alert('Có lỗi khi cập nhật trạng thái');
                } else {
                  loadShipmentData();
                }
              }}
              className="px-3 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium"
            >
              <option value="pending">Chờ xử lý</option>
              <option value="in_progress">Đang thực hiện</option>
              <option value="completed">Hoàn thành</option>
              <option value="cancelled">Đã hủy</option>
            </select>
          </div>
          <div>
            <span className="text-gray-500">Ngày tạo:</span>{' '}
            <span className="font-medium">
              {new Date(shipment.created_at).toLocaleDateString('vi-VN')}
            </span>
          </div>
          {shipment.notes && (
            <div className="col-span-2">
              <span className="text-gray-500">Ghi chú:</span>{' '}
              <span className="font-medium">{shipment.notes}</span>
            </div>
          )}
        </div>

        {(() => {
          const financials = calculateShipmentFinancials();
          const totalRevenue = financials.revenueWithInvoice + financials.revenueWithoutInvoice;
          const totalExpense = financials.expenseWithInvoice + financials.expenseWithoutInvoice;
          const profit = totalRevenue - totalExpense;
          const profitMargin = totalRevenue > 0 ? (profit / totalRevenue * 100) : 0;

          return (
            <>
              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-sm font-semibold text-gray-700 uppercase">Tổng quan tài chính</h3>
                  <button
                    onClick={() => setIsFinancialDetailOpen(true)}
                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                  >
                    <Eye size={16} />
                    Xem chi tiết
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-4">
                  <div className="bg-green-50 rounded-lg p-3">
                    <div className="text-xs text-gray-600 mb-1">Doanh thu</div>
                    <div className="text-lg font-bold text-green-600">
                      {formatCurrency(totalRevenue)}
                    </div>
                  </div>
                  <div className="bg-red-50 rounded-lg p-3">
                    <div className="text-xs text-gray-600 mb-1">Chi phí</div>
                    <div className="text-lg font-bold text-red-600">
                      {formatCurrency(totalExpense)}
                    </div>
                  </div>
                  <div className={`${profit >= 0 ? 'bg-blue-50' : 'bg-red-50'} rounded-lg p-3`}>
                    <div className="text-xs text-gray-600 mb-1">Lợi nhuận</div>
                    <div className={`text-lg font-bold ${profit >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {formatCurrency(profit)}
                    </div>
                  </div>
                  <div className={`${profitMargin >= 0 ? 'bg-blue-50' : 'bg-red-50'} rounded-lg p-3`}>
                    <div className="text-xs text-gray-600 mb-1">Tỷ lệ LN</div>
                    <div className={`text-lg font-bold ${profitMargin >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {profitMargin.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            </>
          );
        })()}
      </div>

      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold text-gray-800">Work Orders</h2>
        <button
          onClick={() => {
            setEditingWO(null);
            setWOFormData({ name: '', description: '' });
            setIsWOModalOpen(true);
          }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition"
        >
          <Plus size={20} />
          Thêm Order
        </button>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Tên Order
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Mô tả
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Doanh thu
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Chi phí
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Lợi nhuận
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Tỷ lệ LN
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Trạng thái
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {workOrders.map((wo) => {
                const totals = calculateWOTotal(wo.items || []);
                const profit = totals.revenue - totals.expense;
                const profitMargin = totals.revenue > 0 ? (profit / totals.revenue * 100) : 0;
                const isExpanded = expandedWO === wo.id;
                const missingInvoiceCount = wo.items?.filter(item =>
                  item.has_invoice && (!item.invoices || item.invoices.length === 0)
                ).length || 0;

                return (
                  <React.Fragment key={wo.id}>
                    <tr className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2">
                          <button
                            onClick={() => setExpandedWO(isExpanded ? null : wo.id)}
                            className="text-gray-400 hover:text-gray-600 mt-1"
                          >
                            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                          </button>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-900">{wo.name}</span>
                              {missingInvoiceCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800" title={`${missingInvoiceCount} item(s) thiếu hóa đơn`}>
                                  <AlertTriangle size={12} />
                                  {missingInvoiceCount}
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-gray-500">{wo.order_number}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-600 line-clamp-2">{wo.description}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {wo.items?.length || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold text-green-600">
                          {formatCurrency(totals.revenue)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-semibold text-red-600">
                          {formatCurrency(totals.expense)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-bold ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {formatCurrency(profit)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className={`font-semibold ${profitMargin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {profitMargin.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center gap-1">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                            {wo.items?.filter(i => i.status === 'pending').length || 0}
                          </span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                            {wo.items?.filter(i => i.status === 'completed').length || 0}
                          </span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                            {wo.items?.filter(i => i.status === 'cancelled').length || 0}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedWOId(wo.id);
                              setEditingItem(null);
                              setIsViewingItem(false);
                              setItemFormData({
                                description: '',
                                quantity: 1,
                                unit: 'pcs',
                                type: 'expense' as 'expense' | 'revenue',
                                amount: 0,
                                has_invoice: false,
                                status: 'pending',
                                partner_id: null
                              });
                              setIsItemModalOpen(true);
                            }}
                            className="text-green-600 hover:text-green-900"
                            title="Thêm item"
                          >
                            <Plus size={18} />
                          </button>
                          <button
                            onClick={() => {
                              setEditingWO(wo);
                              setWOFormData({
                                name: wo.name || '',
                                description: wo.description || ''
                              });
                              setIsWOModalOpen(true);
                            }}
                            className="text-blue-600 hover:text-blue-900"
                            title="Chỉnh sửa"
                          >
                            <Edit2 size={18} />
                          </button>
                          <button
                            onClick={() => handleDeleteWO(wo.id)}
                            className="text-red-600 hover:text-red-900"
                            title="Xóa"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan={9} className="p-0 bg-gray-50">
                          {wo.items && wo.items.length > 0 ? (
                            <div className="p-4">
                              <h4 className="text-sm font-semibold text-gray-700 mb-3">Chi tiết Items ({wo.items.length})</h4>
                              <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Mô tả</th>
                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">SL/ĐV</th>
                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Loại</th>
                                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">Số tiền</th>
                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Hóa đơn</th>
                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Trạng thái</th>
                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-gray-200">
                                {wo.items.map((item) => {
                                  const totals = item.lines && item.lines.length > 0
                                    ? calculateItemTotalsFromLines(item.lines)
                                    : item.type === 'expense'
                                      ? { expense: Number(item.amount), revenue: 0 }
                                      : { expense: 0, revenue: Number(item.amount) };
                                  const isItemExpanded = expandedItem === item.id;
                                  const isMissingInvoice = item.has_invoice && (!item.invoices || item.invoices.length === 0);

                                  return (
                                    <React.Fragment key={item.id}>
                                      <tr className={`hover:bg-gray-50 ${isMissingInvoice ? 'bg-red-50' : ''}`}>
                                        <td className="px-3 py-3">
                                          <div className="flex items-center gap-2">
                                            {item.lines && item.lines.length > 0 && (
                                              <button
                                                onClick={() => setExpandedItem(isItemExpanded ? null : item.id)}
                                                className="text-gray-400 hover:text-gray-600"
                                              >
                                                {isItemExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                              </button>
                                            )}
                                            <div>
                                              <div className="font-medium text-gray-900">{item.description}</div>
                                              {item.lines && item.lines.length > 0 && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 mt-1">
                                                  {item.lines.length} dòng
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </td>
                                        <td className="px-3 py-3 text-center text-gray-700">
                                          {item.quantity} {item.unit}
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                            item.type === 'expense' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                                          }`}>
                                            {item.type === 'expense' ? 'Chi' : 'Thu'}
                                          </span>
                                        </td>
                                        <td className="px-3 py-3 text-right">
                                          <span className={`font-bold ${item.type === 'revenue' ? 'text-green-600' : 'text-red-600'}`}>
                                            {item.type === 'revenue' ? formatCurrency(totals.revenue) : formatCurrency(totals.expense)}
                                          </span>
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                          {isMissingInvoice ? (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800" title="Cần upload hóa đơn">
                                              <AlertTriangle size={12} />
                                              Thiếu HĐ
                                            </span>
                                          ) : item.has_invoice ? (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                              Có HĐ
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                              Không HĐ
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-3 py-3 text-center">
                                          {getStatusBadge(item.status)}
                                        </td>
                                        <td className="px-3 py-3">
                                          <div className="flex gap-2 justify-center">
                                            {item.lines && item.lines.length > 0 && (
                                              <button
                                                onClick={() => {
                                                  setSelectedItemId(item.id);
                                                  setEditingLine(null);
                                                  setLineFormData({
                                                    description: '',
                                                    quantity: 1,
                                                    unit_price: 0,
                                                    type: 'expense',
                                                    vat_included: false,
                                                    vat_percentage: 0
                                                  });
                                                  setIsLineModalOpen(true);
                                                }}
                                                className="text-green-600 hover:text-green-900 p-1 hover:bg-green-50 rounded transition-colors"
                                                title="Thêm dòng"
                                              >
                                                <Plus size={16} />
                                              </button>
                                            )}
                                            <button
                                              onClick={async () => {
                                                setSelectedWOId(wo.id);
                                                setEditingItem(item);
                                                setIsViewingItem(true);
                                                setItemFormData({
                                                  description: item.description,
                                                  quantity: Number(item.quantity),
                                                  unit: item.unit,
                                                  type: item.type,
                                                  amount: Number(item.amount),
                                                  has_invoice: item.has_invoice,
                                                  status: item.status || 'pending',
                                                  partner_id: item.partner_id || null
                                                });

                                                if (item.invoices && item.invoices.length > 0) {
                                                  const invoiceType = item.type === 'expense' ? 'input' : 'output';
                                                  const invoice = item.invoices.find(inv => inv.invoice_type === invoiceType);
                                                  setExistingInvoice(invoice || null);
                                                }

                                                setIsItemModalOpen(true);
                                              }}
                                              className="text-blue-600 hover:text-blue-900 p-1 hover:bg-blue-50 rounded transition-colors"
                                              title="Cập nhật"
                                            >
                                              <Edit2 size={16} />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>

                                      {isItemExpanded && item.lines && item.lines.length > 0 && (
                                        <tr>
                                          <td colSpan={7} className="p-0">
                                            <div className="bg-gray-50 px-6 py-4">
                                              <h6 className="text-sm font-semibold text-gray-700 mb-3">Chi tiết dòng ({item.lines.length})</h6>
                                              <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                  <thead className="bg-gray-200">
                                                    <tr>
                                                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Mô tả</th>
                                                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">SL</th>
                                                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">Đơn giá</th>
                                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Loại</th>
                                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">VAT</th>
                                                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">Tổng</th>
                                                      <th className="px-3 py-2 text-center text-xs font-semibold text-gray-600">Actions</th>
                                                    </tr>
                                                  </thead>
                                                  <tbody className="bg-white divide-y divide-gray-200">
                                                    {item.lines.map((line) => {
                                                      const lineTotal = calculateLineTotal(line);
                                                      return (
                                                        <tr key={line.id} className="hover:bg-gray-50">
                                                          <td className="px-3 py-2 text-gray-900">{line.description}</td>
                                                          <td className="px-3 py-2 text-right text-gray-700">{line.quantity}</td>
                                                          <td className="px-3 py-2 text-right text-gray-700">{formatCurrency(Number(line.unit_price))}</td>
                                                          <td className="px-3 py-2 text-center">
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                                              line.type === 'expense' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                                                            }`}>
                                                              {line.type === 'expense' ? 'Chi' : 'Thu'}
                                                            </span>
                                                          </td>
                                                          <td className="px-3 py-2 text-center text-gray-700">
                                                            {line.vat_included ? `${line.vat_percentage}%` : '-'}
                                                          </td>
                                                          <td className="px-3 py-2 text-right">
                                                            <span className={`font-semibold ${line.type === 'expense' ? 'text-red-600' : 'text-green-600'}`}>
                                                              {formatCurrency(lineTotal)}
                                                            </span>
                                                          </td>
                                                          <td className="px-3 py-2">
                                                            <div className="flex gap-2 justify-center">
                                                              <button
                                                                onClick={() => {
                                                                  setSelectedItemId(item.id);
                                                                  setEditingLine(line);
                                                                  setLineFormData({
                                                                    description: line.description,
                                                                    quantity: Number(line.quantity),
                                                                    unit_price: Number(line.unit_price),
                                                                    type: line.type,
                                                                    vat_included: line.vat_included || false,
                                                                    vat_percentage: Number(line.vat_percentage) || 0
                                                                  });
                                                                  setIsLineModalOpen(true);
                                                                }}
                                                                className="text-blue-600 hover:text-blue-900"
                                                                title="Chỉnh sửa"
                                                              >
                                                                <Edit2 size={14} />
                                                              </button>
                                                              <button
                                                                onClick={() => handleDeleteLine(line.id)}
                                                                className="text-red-600 hover:text-red-900"
                                                                title="Xóa"
                                                              >
                                                                <Trash2 size={14} />
                                                              </button>
                                                            </div>
                                                          </td>
                                                        </tr>
                                                      );
                                                    })}
                                                  </tbody>
                                                </table>
                                              </div>
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ) : (
                            <div className="p-6 text-center">
                              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gray-200 mb-3">
                                <Plus size={24} className="text-gray-400" />
                              </div>
                              <p className="text-sm text-gray-500">Chưa có item nào</p>
                              <p className="text-xs text-gray-400 mt-1">Nhấn nút + ở trên để thêm item mới</p>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isWOModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {editingWO ? 'Chỉnh sửa Work Order' : 'Thêm Work Order'}
              </h2>
              <button onClick={() => setIsWOModalOpen(false)}>
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleWOSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tên Order *
                </label>
                <input
                  type="text"
                  required
                  value={woFormData.name}
                  onChange={(e) => setWOFormData({ ...woFormData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Nhập tên order"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mô tả
                </label>
                <textarea
                  value={woFormData.description}
                  onChange={(e) => setWOFormData({ ...woFormData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Nhập mô tả chi tiết"
                />
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setIsWOModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {editingWO ? 'Cập nhật' : 'Thêm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isItemModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {isViewingItem ? 'Xem chi tiết Item' : editingItem ? 'Chỉnh sửa Item' : 'Thêm Item'}
              </h2>
              <button onClick={() => {
                setIsItemModalOpen(false);
                setIsViewingItem(false);
              }}>
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleItemSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mô tả *
                </label>
                <input
                  type="text"
                  required
                  disabled={isViewingItem}
                  value={itemFormData.description}
                  onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Số lượng
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    disabled={isViewingItem}
                    value={itemFormData.quantity}
                    onChange={(e) => setItemFormData({ ...itemFormData, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Đơn vị
                  </label>
                  <input
                    type="text"
                    disabled={isViewingItem}
                    value={itemFormData.unit}
                    onChange={(e) => setItemFormData({ ...itemFormData, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="has_invoice"
                  disabled={isViewingItem}
                  checked={itemFormData.has_invoice}
                  onChange={(e) => setItemFormData({ ...itemFormData, has_invoice: e.target.checked })}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
                <label htmlFor="has_invoice" className="ml-2 block text-sm font-medium text-gray-700">
                  Có hóa đơn
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Loại
                </label>
                <select
                  disabled={isViewingItem}
                  value={itemFormData.type}
                  onChange={(e) => setItemFormData({ ...itemFormData, type: e.target.value as 'expense' | 'revenue', partner_id: e.target.value === 'revenue' ? null : itemFormData.partner_id })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="expense">Chi phí</option>
                  <option value="revenue">Doanh thu</option>
                </select>
              </div>

              {itemFormData.type === 'expense' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Đối tác
                  </label>
                  <select
                    disabled={isViewingItem}
                    value={itemFormData.partner_id || ''}
                    onChange={(e) => setItemFormData({ ...itemFormData, partner_id: e.target.value || null })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  >
                    <option value="">-- Chọn đối tác --</option>
                    {partners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.partner_code} - {partner.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">Đối tác cung cấp dịch vụ hoặc nhận chi phí</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Số tiền (VNĐ)
                </label>
                <input
                  type="number"
                  step="0.01"
                  disabled={isViewingItem}
                  value={itemFormData.amount}
                  onChange={(e) => setItemFormData({ ...itemFormData, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Trạng thái
                </label>
                <select
                  disabled={isViewingItem}
                  value={itemFormData.status}
                  onChange={(e) => setItemFormData({ ...itemFormData, status: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  <option value="pending">Chờ xử lý</option>
                  <option value="in_progress">Đang thực hiện</option>
                  <option value="completed">Hoàn thành</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>

              {itemFormData.has_invoice && (
                <div className="border-t pt-4 space-y-4">
                  <h4 className="text-sm font-semibold text-gray-700">Hóa đơn</h4>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {itemFormData.type === 'expense' ? 'Hóa đơn đầu vào' : 'Hóa đơn đầu ra'}
                    </label>
                    <input
                      type="file"
                      disabled={isViewingItem}
                      accept="image/*,.pdf"
                      onChange={(e) => setInvoiceFile(e.target.files?.[0] || null)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                    />
                    {existingInvoice && (
                      <p className="mt-1 text-sm text-gray-500">
                        File hiện tại: {existingInvoice.file_name}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3 justify-end">
                {isViewingItem ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsItemModalOpen(false);
                      setIsViewingItem(false);
                    }}
                    className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
                  >
                    Đóng
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsItemModalOpen(false);
                        setIsViewingItem(false);
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                    >
                      {editingItem ? 'Cập nhật' : 'Thêm'}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {isLineModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                {editingLine ? 'Chỉnh sửa Dòng' : 'Thêm Dòng'}
              </h2>
              <button onClick={() => setIsLineModalOpen(false)}>
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleLineSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mô tả *
                </label>
                <input
                  type="text"
                  required
                  value={lineFormData.description}
                  onChange={(e) => setLineFormData({ ...lineFormData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Loại *
                </label>
                <select
                  required
                  value={lineFormData.type}
                  onChange={(e) => setLineFormData({ ...lineFormData, type: e.target.value as 'expense' | 'revenue' })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="expense">Chi phí</option>
                  <option value="revenue">Doanh thu</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Số lượng *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0"
                    value={lineFormData.quantity}
                    onChange={(e) => setLineFormData({ ...lineFormData, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Đơn giá *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0"
                    value={lineFormData.unit_price}
                    onChange={(e) => setLineFormData({ ...lineFormData, unit_price: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <div className="flex items-center mb-3">
                  <input
                    type="checkbox"
                    id="vat_included"
                    checked={lineFormData.vat_included}
                    onChange={(e) => setLineFormData({
                      ...lineFormData,
                      vat_included: e.target.checked,
                      vat_percentage: e.target.checked ? lineFormData.vat_percentage || 10 : 0
                    })}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="vat_included" className="ml-2 text-sm font-medium text-gray-700">
                    Có VAT
                  </label>
                </div>

                {lineFormData.vat_included && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      % VAT *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required={lineFormData.vat_included}
                      min="0"
                      max="100"
                      value={lineFormData.vat_percentage}
                      onChange={(e) => setLineFormData({ ...lineFormData, vat_percentage: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>

              <div className="bg-gray-50 p-3 rounded-md">
                <div className="text-sm text-gray-600 mb-1">Tổng cộng:</div>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Thành tiền:</span>
                    <span className="font-semibold">{formatCurrency(lineFormData.quantity * lineFormData.unit_price)}</span>
                  </div>
                  {lineFormData.vat_included && (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">VAT ({lineFormData.vat_percentage}%):</span>
                        <span className="font-semibold">{formatCurrency(lineFormData.quantity * lineFormData.unit_price * lineFormData.vat_percentage / 100)}</span>
                      </div>
                      <div className="flex justify-between text-base pt-2 border-t border-gray-300">
                        <span className="font-semibold">Tổng:</span>
                        <span className={`font-bold text-lg ${lineFormData.type === 'expense' ? 'text-red-600' : 'text-green-600'}`}>
                          {formatCurrency(lineFormData.quantity * lineFormData.unit_price * (1 + lineFormData.vat_percentage / 100))}
                        </span>
                      </div>
                    </>
                  )}
                  {!lineFormData.vat_included && (
                    <div className="flex justify-between text-base pt-2 border-t border-gray-300">
                      <span className="font-semibold">Tổng:</span>
                      <span className={`font-bold text-lg ${lineFormData.type === 'expense' ? 'text-red-600' : 'text-green-600'}`}>
                        {formatCurrency(lineFormData.quantity * lineFormData.unit_price)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setIsLineModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  {editingLine ? 'Cập nhật' : 'Thêm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isStatusModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">
                Cập nhật trạng thái lô hàng
              </h2>
              <button onClick={() => setIsStatusModalOpen(false)}>
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleStatusUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mã lô hàng
                </label>
                <input
                  type="text"
                  disabled
                  value={shipment?.shipment_number}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-600 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Trạng thái hiện tại
                </label>
                <div className="px-3 py-2 border border-gray-200 rounded-md bg-gray-50">
                  {shipment && getStatusBadge(shipment.status)}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Trạng thái mới *
                </label>
                <select
                  required
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="pending">Chờ xử lý</option>
                  <option value="in_progress">Đang thực hiện</option>
                  <option value="completed">Hoàn thành</option>
                  <option value="cancelled">Đã hủy</option>
                </select>
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setIsStatusModalOpen(false)}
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

      {isFinancialDetailOpen && (() => {
        const financials = calculateShipmentFinancials();
        const totalRevenue = financials.revenueWithInvoice + financials.revenueWithoutInvoice;
        const totalExpense = financials.expenseWithInvoice + financials.expenseWithoutInvoice;

        return (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-800">
                  Chi tiết tài chính
                </h2>
                <button onClick={() => setIsFinancialDetailOpen(false)}>
                  <X size={24} className="text-gray-500 hover:text-gray-700" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <div className="w-1 h-6 bg-green-500 rounded"></div>
                    Doanh thu
                  </h3>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Có hóa đơn:</span>
                      <span className="font-semibold text-green-600">
                        {formatCurrency(financials.revenueWithInvoice)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Không hóa đơn:</span>
                      <span className="font-semibold text-green-600">
                        {formatCurrency(financials.revenueWithoutInvoice)}
                      </span>
                    </div>
                    <div className="border-t pt-3 flex justify-between items-center">
                      <span className="font-semibold text-gray-800">Tổng doanh thu:</span>
                      <span className="font-bold text-green-600 text-lg">
                        {formatCurrency(totalRevenue)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                    <div className="w-1 h-6 bg-red-500 rounded"></div>
                    Chi phí
                  </h3>
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Có hóa đơn:</span>
                      <span className="font-semibold text-red-600">
                        {formatCurrency(financials.expenseWithInvoice)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Không hóa đơn:</span>
                      <span className="font-semibold text-red-600">
                        {formatCurrency(financials.expenseWithoutInvoice)}
                      </span>
                    </div>
                    <div className="border-t pt-3 flex justify-between items-center">
                      <span className="font-semibold text-gray-800">Tổng chi phí:</span>
                      <span className="font-bold text-red-600 text-lg">
                        {formatCurrency(totalExpense)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold text-gray-800">Lợi nhuận ròng:</span>
                    <span className={`text-2xl font-bold ${totalRevenue - totalExpense >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      {formatCurrency(totalRevenue - totalExpense)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setIsFinancialDetailOpen(false)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
