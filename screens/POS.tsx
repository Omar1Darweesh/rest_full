import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';

import {
  MenuItem,
  OrderItem,
  SalesCenter,
  Hall,
  Table,
  Customer,
  CustomerLocation,
  Order,
} from '../types';

import { menu as menuApi, orders as ordersApi, customers as customersApi, halls as hallsApi, zones as zonesApi } from '../utils/api';
import { NotesIcon, TrashIcon, PlusCircleIcon, HomeIcon, DeliveryIcon, PosIcon, TableIcon, XIcon } from '../components/icons';

import { settings as settingsApi } from '../utils/api'; // Import settings API
import { printKitchenReceipt } from '../utils/printReports'; // Import kitchen printer

const DEFAULT_TAX_RATE = 0.14;
const DEFAULT_SERVICE_CHARGE_RATE = 0.12;
const DELIVERY_FEE = 25.00;

// Helper function to calculate total of items in order
const itemsTotal = (items: OrderItem[]): number => {
  return items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
};

interface POSProps {
  navigateToDashboard: () => void;
  orderToEdit: Order | null;
  onOrderUpdated: () => void;
  tables: Table[];
  parkedOrders: Record<number, OrderItem[]>;
  updateTables: (tables: Table[]) => void;
  updateParkedOrders: (orders: Record<number, OrderItem[]>) => void;
}

const POS: React.FC<POSProps> = ({ navigateToDashboard, orderToEdit, onOrderUpdated, tables, parkedOrders, updateTables, updateParkedOrders }) => {
  const [currentOrder, setCurrentOrder] = useState<OrderItem[]>([]);
  const [activeSalesCenter, setActiveSalesCenter] = useState<SalesCenter | null>(null);
  const [selectedMainGroupId, setSelectedMainGroupId] = useState<number | null>(null);
  const [selectedSubGroupId, setSelectedSubGroupId] = useState<number | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null); // ✅ ADD THIS

  const [isTableModalOpen, setTableModalOpen] = useState(false);
  const [selectedHall, setSelectedHall] = useState<Hall | null>(null);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [isCustomerModalOpen, setCustomerModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<CustomerLocation | null>(null);
  const [isLocationModalOpen, setLocationModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [itemNotesModal, setItemNotesModal] = useState<{ item: OrderItem, isOpen: boolean } | null>(null);
  const [isAddLocationModalOpen, setAddLocationModalOpen] = useState(false);

  // Backend data state
  const [mainGroups, setMainGroups] = useState<any[]>([]);
  const [subGroups, setSubGroups] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]); // ✅ RENAME from allCategories
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>([]);

  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [mockHalls, setMockHalls] = useState<Hall[]>([]);
  const [halls, setHalls] = useState<Hall[]>([]); // Replace mockHalls
  const [allTables, setAllTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [zones, setZones] = useState<any[]>([]); // Add this
  const [selectedZone, setSelectedZone] = useState<any>(null); // Add this

  // Dynamic Settings
  const [taxRate, setTaxRate] = useState(DEFAULT_TAX_RATE);
  const [serviceChargeRate, setServiceChargeRate] = useState(DEFAULT_SERVICE_CHARGE_RATE);

  const [currentQuantity, setCurrentQuantity] = useState<string>('1');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null); // ADD THIS


  // Fetch menu and customers from backend
  useEffect(() => {
    fetchMenuData();
    fetchHallsAndTables();
    fetchCustomers();
    fetchSettings();

    // Fetch Zones
    const fetchZonesList = async () => {
      try {
        const res = await zonesApi.getAll();
        if (res.data.success) {
          setZones(res.data.data);
        }
      } catch (error) {
        console.error("Failed to fetch zones", error);
      }
    };
    fetchZonesList();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await settingsApi.getAll();
      if (response.data.success) {
        const data = response.data.data;
        if (data.tax_rate) setTaxRate(parseFloat(data.tax_rate) / 100);
        if (data.service_charge) setServiceChargeRate(parseFloat(data.service_charge) / 100);
      }
    } catch (error) {
      console.error("Failed to fetch settings, using defaults", error);
    }
  };

  const fetchMenuData = async () => {
    try {
      const response = await menuApi.getHierarchy(); // ✅ CHANGED from getAll()
      if (response.data.success) {
        const hierarchy = response.data.data as any[];

        // Extract all levels
        const allSubs: any[] = [];
        const allCats: any[] = [];
        const allItems: MenuItem[] = [];

        hierarchy.forEach(main => {
          main.subCategories.forEach((sub: any) => {
            allSubs.push({
              id: sub.id,
              name: sub.name,
              mainGroupId: main.id
            });

            sub.categories.forEach((cat: any) => {
              allCats.push({
                id: cat.id,
                name: cat.name,
                subGroupId: sub.id
              });

              cat.items.forEach((item: any) => {
                allItems.push({
                  id: item.id,
                  name: item.name,
                  price: parseFloat(item.price),
                  categoryId: cat.id,
                  isAvailable: item.is_active
                });
              });
            });
          });
        });

        setMainGroups(hierarchy.map((m: any) => ({ id: m.id, name: m.name })));
        setSubGroups(allSubs);
        setCategories(allCats);
        setAllMenuItems(allItems);
        setLoading(false);
      }
    } catch (err) {
      console.error('Failed to load menu:', err);
      setLoading(false);
    }
  };


  const fetchHallsAndTables = async () => {
    try {
      const token = localStorage.getItem('token');
      // Use the halls endpoint which returns nested tables
      const response = await fetch('http://localhost:5000/api/halls', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const resData = await response.json();

      let rawHalls = [];
      if (resData.success && Array.isArray(resData.data)) {
        rawHalls = resData.data;
      } else if (Array.isArray(resData)) {
        rawHalls = resData;
      }

      console.log('Backend Halls Data:', rawHalls);

      // 1. Map Halls
      const mappedHalls = rawHalls.map((h: any) => ({
        id: h.id,
        name: h.name
      }));
      setHalls(mappedHalls);

      // 2. Map Tables correctly
      const mappedTables = rawHalls.flatMap((h: any) =>
        (h.tables || []).map((t: any) => ({
          id: t.id,
          name: t.name,
          hallId: t.hall_id, // Match DB column name
          status: 'available' as const,
          capacity: t.capacity || 4,
        }))
      );
      setAllTables(mappedTables);

      console.log('Mapped Halls:', mappedHalls);
      console.log('Mapped Tables:', mappedTables);

      if (updateTables) updateTables(mappedTables);
    } catch (err) {
      console.error('Failed to load halls and tables:', err);
    }
  };


  const fetchCustomers = async () => {
    try {
      const response = await customersApi.getAll();
      const mapped = response.data.map((c: any) => ({
        id: c.id,
        firstName: c.first_name,
        lastName: c.last_name,
        phone: c.phone,
        locations: (c.locations || []).map((loc: any) => ({
          id: loc.id,
          locationName: loc.locationName || '',
          street: loc.street || '',
          building: loc.building || '',
          floor: loc.floor || '',
          apartment: loc.apartment || '',
          landmark: loc.landmark || '',
          latitude: loc.latitude,
          longitude: loc.longitude,
          kind: loc.kind || 'Home',
          isDefault: loc.isDefault || false
        }))
      }));
      setAllCustomers(mapped);
    } catch (err) {
      console.error('Failed to load customers:', err);
    }
  };

  useEffect(() => {
    if (orderToEdit) {
      setActiveSalesCenter(orderToEdit.salesCenter);

      // ✅ Map backend fields to frontend format
      const itemsWithLineItemId = orderToEdit.items.map((item) => ({
        id: item.item_id,              // Backend: item_id → Frontend: id
        name: item.name_snapshot,       // Backend: name_snapshot → Frontend: name
        price: parseFloat(item.price),
        quantity: parseFloat(item.quantity),
        notes: item.notes || '',
        lineItemId: `${item.id}-${Date.now()}`,  // Use the order_items.id
      }));
      setCurrentOrder(itemsWithLineItemId);

      if (orderToEdit.salesCenter === SalesCenter.Delivery && orderToEdit.customer) {
        setSelectedCustomer(orderToEdit.customer);
      }
      if (orderToEdit.salesCenter === SalesCenter.DineIn && orderToEdit.table) {
        setSelectedTable(orderToEdit.table);
        setSelectedHall(orderToEdit.hall || null);
      }
    }
  }, [orderToEdit]);


  const prerequisitesMet = useMemo(() => {
    if (!activeSalesCenter) return false;
    if (activeSalesCenter === SalesCenter.DineIn && !selectedTable) return false;
    if (activeSalesCenter === SalesCenter.Delivery && (!selectedCustomer || !selectedLocation)) return false;
    return true;
  }, [activeSalesCenter, selectedTable, selectedCustomer, selectedLocation]);

  const subGroupsFiltered = useMemo(() => {
    if (!selectedMainGroupId) return [];
    return subGroups.filter(sg => sg.mainGroupId === selectedMainGroupId);
  }, [selectedMainGroupId, subGroups]);

  const categoriesFiltered = useMemo(() => {
    if (!selectedSubGroupId) return [];
    return categories.filter(c => c.subGroupId === selectedSubGroupId);
  }, [selectedSubGroupId, categories]);



  const menuItems = useMemo(() => {
    // Show ALL items if no main group selected
    if (!selectedMainGroupId) {
      return allMenuItems.filter(item => item.isAvailable);
    }

    // If category selected, show only items in that category
    if (selectedCategoryId) {
      return allMenuItems.filter(item =>
        item.categoryId === selectedCategoryId && item.isAvailable
      );
    }

    // If sub selected but no category, show items in all categories under that sub
    if (selectedSubGroupId) {
      const categoryIds = categoriesFiltered.map(c => c.id);
      return allMenuItems.filter(item =>
        categoryIds.includes(item.categoryId) && item.isAvailable
      );
    }

    // If only main selected, show items in all subs/categories under that main
    const subIds = subGroupsFiltered.map(s => s.id);
    const categoryIds = categories.filter(c => subIds.includes(c.subGroupId)).map(c => c.id);
    return allMenuItems.filter(item =>
      categoryIds.includes(item.categoryId) && item.isAvailable
    );
  }, [selectedMainGroupId, selectedSubGroupId, selectedCategoryId, categoriesFiltered, subGroupsFiltered, categories, allMenuItems]);

  // Calculate totals
  const orderTotalDetails = useMemo(() => {
    // If a zone is selected, use its fee. Otherwise default to DELIVERY_FEE (25) or 0 if not delivery.
    let currentDeliveryFee = 0;
    if (activeSalesCenter === SalesCenter.Delivery) {
      currentDeliveryFee = selectedZone ? parseFloat(selectedZone.delivery_fee) : DELIVERY_FEE;
    }

    const totals = itemsTotal(currentOrder);
    const subtotal = totals;

    // Use dynamic rates from state
    const tax = subtotal * taxRate;
    const serviceCharge = activeSalesCenter === SalesCenter.DineIn ? subtotal * serviceChargeRate : 0;

    // Total
    const total = subtotal + tax + serviceCharge + currentDeliveryFee;

    return {
      subtotal,
      tax,
      serviceCharge,
      deliveryFee: currentDeliveryFee,
      total
    };
  }, [currentOrder, activeSalesCenter, selectedZone, taxRate, serviceChargeRate]);

  const { subtotal, tax: taxAmount, serviceCharge, deliveryFee, total: orderTotal } = orderTotalDetails;

  const resetOrderState = useCallback(() => {
    setCurrentOrder([]);
    setSelectedCustomer(null);
    setSelectedLocation(null);
    setSelectedTable(null);
    setSelectedHall(null);
    if (orderToEdit) {
      onOrderUpdated();
    }
  }, [orderToEdit, onOrderUpdated]);

  const handleSelectSalesCenter = (center: SalesCenter) => {
    if (orderToEdit) return;

    // If clicking the same center, just open its modal if applicable
    if (activeSalesCenter === center) {
      if (center === SalesCenter.DineIn) setTableModalOpen(true);
      if (center === SalesCenter.Delivery) setCustomerModalOpen(true);
      return;
    }

    if (currentOrder.length > 0 && !window.confirm("هل أنت متأكد من تغيير مركز البيع؟ سيتم حذف الطلب الحالي.")) return;
    resetOrderState();
    setActiveSalesCenter(center);
    if (center === SalesCenter.DineIn) setTableModalOpen(true);
    if (center === SalesCenter.Delivery) setCustomerModalOpen(true);
  };

  const handleSelectTable = (table: Table) => {
    if (selectedTable && currentOrder.length > 0 && selectedTable.id !== table.id) {
      updateParkedOrders({ ...parkedOrders, [selectedTable.id]: currentOrder });
    } else if (selectedTable && selectedTable.id === table.id) {
      setTableModalOpen(false);
      return;
    }

    setSelectedTable(table);
    setTableModalOpen(false);

    if (parkedOrders[table.id]) {
      setCurrentOrder(parkedOrders[table.id]);
    } else {
      setCurrentOrder([]);
    }

    // Ensure hall search works with both number and string IDs
    const hall = halls.find(h => String(h.id) === String(table.hallId));
    setSelectedHall(hall || null);
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerModalOpen(false);
    if (customer.locations && customer.locations.length > 0) {
      setLocationModalOpen(true);
    } else {
      alert('هذا العميل ليس لديه عناوين. يرجى إضافة عنوان من شاشة العملاء.');
    }
  };

  const handleAddItem = (item: MenuItem) => {
    if (!orderToEdit && !prerequisitesMet) {
      alert('يرجى اختيار طاولة أو عميل أولاً');
      return;
    }

    // Just select the item, don't add yet
    setSelectedItem(item);
    setCurrentQuantity('1'); // Reset quantity when selecting new item
  };

  const handleConfirmSelection = useCallback(() => {
    if (!selectedItem) return;

    const qty = parseInt(currentQuantity) || 1;
    const existingItem = currentOrder.find(
      (orderItem) => orderItem.id === selectedItem.id && !orderItem.notes
    );

    if (existingItem) {
      setCurrentOrder(
        currentOrder.map((orderItem) =>
          orderItem.lineItemId === existingItem.lineItemId
            ? { ...orderItem, quantity: orderItem.quantity + qty }
            : orderItem
        )
      );
    } else {
      const newItem: OrderItem = {
        ...selectedItem,
        quantity: qty,
        lineItemId: `${selectedItem.id}-${Date.now()}`,
      };
      setCurrentOrder((prev) => [...prev, newItem]);
    }

    // Reset after adding
    setSelectedItem(null);
    setCurrentQuantity('1');
  }, [selectedItem, currentQuantity, currentOrder]);

  // Physical keyboard support for quantity
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Only block if typing in input fields INSIDE modals or other forms
      // But allow keyboard input when just on the POS screen
      const target = e.target as HTMLElement;

      // If typing in a modal input/textarea, ignore
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }

      // Number keys (0-9)
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault(); // Prevent default browser behavior
        setCurrentQuantity((prev) => {
          const newQty = prev === '1' ? e.key : prev + e.key;
          return newQty.slice(0, 3); // Max 3 digits (999)
        });
      }

      // Backspace
      if (e.key === 'Backspace') {
        e.preventDefault();
        setCurrentQuantity((prev) => (prev.length > 1 ? prev.slice(0, -1) : '1'));
      }

      // C key to clear
      if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setCurrentQuantity('1');
      }

      // Enter key to confirm selection
      if (e.key === 'Enter' && selectedItem) {
        e.preventDefault();
        handleConfirmSelection();
      }

      // Escape to cancel selection
      if (e.key === 'Escape' && selectedItem) {
        e.preventDefault();
        setSelectedItem(null);
        setCurrentQuantity('1');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [selectedItem, handleConfirmSelection]);


  const handleUpdateQuantity = (lineItemId: string, change: number) => {
    setCurrentOrder(currentOrder.map(item => {
      if (item.lineItemId === lineItemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
      }
      return item;
    }).filter(Boolean) as OrderItem[]);
  };

  const handleRemoveItem = (lineItemId: string) => {
    setCurrentOrder(currentOrder.filter(item => item.lineItemId !== lineItemId));
  };

  const handleUpdateNotes = (lineItemId: string, notes: string) => {
    setCurrentOrder(currentOrder.map(item => item.lineItemId === lineItemId ? { ...item, notes } : item));
    setItemNotesModal(null);
  };

  const handleSendToKitchen = async () => {
    if (!selectedTable) return;

    try {
      // 1. Persist order to backend
      const orderData = {
        salesCenter: 'DineIn',
        customerId: null,
        driverId: null,
        hallId: selectedHall?.id || null,
        tableId: selectedTable.id,
        items: currentOrder.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price,
          notes: item.notes || ''
        })),
        paymentMethod: 'cash', // Default or allow selection later
        deliveryFee: 0
      };

      const response = await ordersApi.create(orderData);

      if (response.data.success) {
        const orderId = response.data.data.user_facing_id;

        // ✅ Print Kitchen Receipt
        printKitchenReceipt({
          orderNumber: orderId,
          orderType: 'DineIn',
          tableNumber: `${selectedHall?.name} - ${selectedTable.name}`,
          items: currentOrder.map(item => ({
            name: item.name,
            quantity: item.quantity,
            notes: item.notes
          })),
          createdAt: new Date()
        });

        // ✅ Show Order Number Modal
        updateParkedOrders({ ...parkedOrders, [selectedTable.id]: currentOrder });
        updateTables(tables.map(t => t.id === selectedTable.id ? { ...t, status: 'occupied' as const } : t));

        // Reset immediately without modal
        resetOrderState();
        setActiveSalesCenter(SalesCenter.DineIn);
        setTableModalOpen(true);

      }
    } catch (error: any) {
      console.error('Send to kitchen failed:', error);
      alert('فشل إرسال الطلب للمطبخ: ' + (error.response?.data?.error || error.message));
    }
  };

  const handleFinalizeOrder = async () => {
    if (currentOrder.length === 0) return alert("الطلب فارغ!");
    if (activeSalesCenter === SalesCenter.Delivery) {
      if (!selectedLocation) {
        alert('⚠️ يرجى اختيار عنوان التوصيل');
        return;
      }
      if (!selectedLocation.latitude || !selectedLocation.longitude) {
        const confirmed = window.confirm(
          '⚠️ هذا عنوان جديد بدون GPS\n\n' +
          'سيتم إنشاء الطلب بالعنوان النصي فقط.\n' +
          'السائق سيحدد الموقع تلقائياً عند الوصول للعميل.\n\n' +
          'هل تريد المتابعة؟'
        );

        if (!confirmed) {
          setLocationModalOpen(true); // Reopen location picker
          return;
        }
        // ✅ If confirmed, continue creating the order below
      }

    }

    try {
      const salesCenterMap: Record<SalesCenter, string> = {
        [SalesCenter.DineIn]: 'DineIn',
        [SalesCenter.Takeaway]: 'Takeaway',
        [SalesCenter.Delivery]: 'Delivery'
      };
      const orderData = {
        salesCenter: salesCenterMap[activeSalesCenter!],
        customerId: selectedCustomer?.id || null,
        customerLocationId: selectedLocation?.id || null,
        driverId: null,
        hallId: selectedHall?.id || null,
        tableId: selectedTable?.id || null,
        items: currentOrder.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price,
          notes: item.notes || ''
        })),
        paymentMethod: paymentMethod,
        deliveryFee: deliveryFee
      };
      const response = await ordersApi.create(orderData);
      if (response.data.success) {
        const orderId = response.data.data.user_facing_id;

        // ✅ Print Kitchen Receipt
        printKitchenReceipt({
          orderNumber: orderId,
          orderType: salesCenterMap[activeSalesCenter!],
          tableNumber: selectedTable ? `${selectedHall?.name} - ${selectedTable.name}` : undefined,
          customerName: selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : undefined,
          items: currentOrder.map(item => ({
            name: item.name,
            quantity: item.quantity,
            notes: item.notes
          })),
          createdAt: new Date()
        });

        // Reset immediately without modal
        if (activeSalesCenter === SalesCenter.DineIn && selectedTable) {
          const newParked = { ...parkedOrders };
          delete newParked[selectedTable.id];
          updateParkedOrders(newParked);
          updateTables(tables.map(t => t.id === selectedTable.id ? { ...t, status: 'available' as const } : t));
        }

        resetOrderState();
        setActiveSalesCenter(null);

      }
    } catch (error: any) {
      console.error('Order creation failed:', error);
      alert('فشل إنشاء الطلب: ' + (error.response?.data?.error || 'خطأ غير معروف'));
    }
  };

  const handleDineInPayment = async () => {
    if (!selectedTable) return;
    await handleFinalizeOrder();
  };

  const handleUpdateOrder = async () => {
    if (!orderToEdit) return;

    console.log('🔍 Order Data:', {
      id: orderToEdit.id,
      orderNo: orderToEdit.orderNo,
      userfacingid: orderToEdit.userfacingid,
      userFacingId: (orderToEdit as any).userFacingId,
      fullObject: orderToEdit
    });

    try {
      const salesCenterMap: Record<SalesCenter, string> = {
        [SalesCenter.DineIn]: 'DineIn',
        [SalesCenter.Takeaway]: 'Takeaway',
        [SalesCenter.Delivery]: 'Delivery',
      };

      // ✅ Use activeSalesCenter first, then fallback to orderToEdit
      const salesCenterValue = activeSalesCenter || orderToEdit.salesCenter;

      // ✅ Add debug log
      console.log('🔍 Sales Center Debug:', {
        activeSalesCenter,
        orderToEditSalesCenter: orderToEdit.salesCenter,
        finalValue: salesCenterValue,
        mapped: salesCenterMap[salesCenterValue as SalesCenter]
      });

      const response = await ordersApi.update(orderToEdit.id, {
        salesCenter: salesCenterMap[salesCenterValue as SalesCenter] || 'DineIn',
        customerId: selectedCustomer?.id || orderToEdit.customer?.id || null,  // ✅ Keep original
        customerLocationId: selectedLocation?.id || orderToEdit.customerLocationId || null,  // ✅ Keep original
        driverId: null,
        hallId: selectedHall?.id || orderToEdit.hall?.id || null,  // ✅ Keep original
        tableId: selectedTable?.id || orderToEdit.table?.id || null,  // ✅ Keep original
        items: currentOrder.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price,
          notes: item.notes || ''
        })),
        paymentMethod: paymentMethod,
        deliveryFee: deliveryFee
      });


      // ✅✅✅ GET VERSION NUMBER ✅✅✅
      const newVersion = response.data.data?.version || 2;
      console.log('📦 New Version:', newVersion);

      printKitchenReceipt({
        orderNumber: orderToEdit.orderNo || `ORD-${orderToEdit.id}`,
        orderType: (salesCenterMap[salesCenterValue as SalesCenter] || 'DineIn') as 'DineIn' | 'Takeaway' | 'Delivery',
        tableNumber: selectedTable ? `${selectedHall?.name} - ${selectedTable.name}` : undefined,
        customerName: selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : undefined,
        items: currentOrder.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          notes: item.notes,
        })),
        createdAt: new Date(),
        isUpdate: true,
        originalOrderNumber: (orderToEdit as any).userFacingId || (orderToEdit as any).userfacingid || orderToEdit.orderNo || `ORD-${orderToEdit.id}`,
        version: newVersion,  // ✅✅✅ ADD VERSION ✅✅✅
      });

      alert('✅ تم تحديث الطلب بنجاح!');

      // Clear parked order if it's dine-in
      if (orderToEdit.salesCenter === SalesCenter.DineIn && selectedTable) {
        const newParked = { ...parkedOrders };
        delete newParked[selectedTable.id];
        updateParkedOrders(newParked);
      }

      resetOrderState();
      navigateToDashboard();
    } catch (error: any) {
      console.error('Order update failed:', error);
      alert(error.response?.data?.error || 'فشل تحديث الطلب');
    }
  };


  const handleNavigateHome = () => {
    if (orderToEdit) {
      onOrderUpdated();
    }
    navigateToDashboard();
  };

  const renderActionButtons = () => {
    if (orderToEdit) {
      return (
        <button onClick={handleUpdateOrder} className="col-span-2 px-4 py-3 bg-blue-600 dark:bg-amber-600 text-white rounded-lg font-bold hover:bg-blue-700 dark:hover:bg-amber-700">
          تحديث الطلب
        </button>
      );
    }
    if (activeSalesCenter === SalesCenter.DineIn) {
      if (selectedTable && parkedOrders[selectedTable.id] || currentOrder.length > 0 && selectedTable && !parkedOrders[selectedTable.id]) {
        return (
          <>
            <button onClick={handleSendToKitchen} className="px-4 py-3 bg-orange-500 dark:bg-amber-700 text-white rounded-lg font-bold hover:bg-orange-600 dark:hover:bg-amber-800">
              إرسال للمطبخ
            </button>
            <button onClick={handleDineInPayment} disabled={currentOrder.length === 0} className="px-4 py-3 bg-green-600 dark:bg-green-700 text-white rounded-lg font-bold hover:bg-green-700 dark:hover:bg-green-800 disabled:opacity-50">
              دفع
            </button>
          </>
        );
      }
    }
    if (activeSalesCenter === SalesCenter.Takeaway || activeSalesCenter === SalesCenter.Delivery) {
      return (
        <button onClick={handleFinalizeOrder} disabled={currentOrder.length === 0 || !prerequisitesMet} className="col-span-2 px-4 py-3 bg-green-600 dark:bg-green-700 text-white rounded-lg font-bold hover:bg-green-700 dark:hover:bg-green-800 disabled:opacity-50">
          تأكيد ودفع
        </button>
      );
    }
    return (
      <div className="col-span-2 text-center text-gray-500 dark:text-gray-400">
        اختر مركز بيع
      </div>
    );
  };

  // Modal Components (defined inside POS component)
  const TableSelectionModal: React.FC<{
    tables: Table[],
    onSelect: (t: Table) => void,
    onClose: () => void,
    halls: Hall[],
  }> = ({ tables, onSelect, onClose, halls, parkedOrders }) => {
    // Start with the first hall's ID as soon as halls are available
    const [selectedHallId, setSelectedHallId] = useState<number | null>(() => {
      return halls.length > 0 ? halls[0].id : null;
    });

    // Handle halls loading after modal opens or halls changing
    useEffect(() => {
      if (selectedHallId === null && halls.length > 0) {
        setSelectedHallId(halls[0].id);
      }
    }, [halls, selectedHallId]);

    // Ensure we handle potential type differences between hall.id (number) and table.hallId (could be string from DB)
    const tablesInHall = tables.filter(t => String(t.hallId) === String(selectedHallId));

    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-3xl font-extrabold text-gray-900 dark:text-amber-400">اختر طاولة</h2>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition">
              <XIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Hall Tabs */}
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600">
            {halls.map(h => (
              <button
                key={h.id}
                onClick={() => setSelectedHallId(h.id)}
                className={`px-6 py-2 rounded-xl font-bold transition-all whitespace-nowrap shadow-sm ${String(selectedHallId) === String(h.id)
                  ? 'bg-blue-600 dark:bg-amber-600 text-white scale-105'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
              >
                {h.name}
              </button>
            ))}
          </div>

          {/* Tables Grid */}
          <div className="flex-1 overflow-y-auto px-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 mb-4">
              {tablesInHall.map(table => {
                const hasOrder = parkedOrders[table.id] && parkedOrders[table.id].length > 0;
                return (
                  <button
                    key={table.id}
                    onClick={() => onSelect(table)}
                    className={`p-4 rounded-2xl font-black text-xl aspect-square flex flex-col items-center justify-center shadow-md transition-all transform hover:scale-105 border-4 ${hasOrder
                      ? 'bg-red-500 text-white border-red-200 dark:border-red-900/50 hover:bg-red-600'
                      : 'bg-green-500 text-white border-green-200 dark:border-green-900/50 hover:bg-green-600'
                      }`}
                  >
                    <span className="text-sm opacity-80 mb-1">طاولة</span>
                    {table.name}
                    {hasOrder && <span className="text-xs mt-1 bg-white/20 px-2 py-0.5 rounded-full">مشغولة</span>}
                  </button>
                );
              })}
              {tablesInHall.length === 0 && (
                <div className="col-span-full py-12 text-center text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/50 rounded-2xl border-2 border-dashed border-gray-200 dark:border-gray-700">
                  لا توجد طاولات مضافة لهذه الصالة
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t dark:border-gray-700">
            <button
              onClick={onClose}
              className="w-full px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-xl font-bold hover:bg-gray-300 dark:hover:bg-gray-600 transition"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    );
  };

  const AddLocationModal: React.FC<{
    customer: Customer;
    onSave: (location: CustomerLocation) => void;
    onClose: () => void;
  }> = ({ customer, onSave, onClose }) => {
    const [formData, setFormData] = useState({
      locationName: '',
      street: '',
      building: '',
      floor: '',
      apartment: '',
      landmark: '',
      kind: 'Home',
      isDefault: false
    });

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();

      try {
        const response = await fetch(
          `http://localhost:5000/api/customers/${customer.id}/locations`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
              locationName: formData.locationName,
              zoneId: null,
              street: formData.street,
              building: formData.building,
              floor: formData.floor,
              apartment: formData.apartment,
              landmark: formData.landmark,
              latitude: null,  // Will be filled by driver
              longitude: null, // Will be filled by driver
              kind: formData.kind,
              isDefault: formData.isDefault
            })
          }
        );

        const data = await response.json();

        const newLocation: CustomerLocation = {
          id: data.id,
          locationName: data.location_name || '',
          street: data.street || '',
          building: data.building || '',
          floor: data.floor || '',
          apartment: data.apartment || '',
          landmark: data.landmark || '',
          latitude: data.latitude,
          longitude: data.longitude,
          kind: data.kind || 'Home',
          isDefault: data.is_default || false
        };

        alert('✅ تم إضافة العنوان بنجاح!\n⚠️ سيتم تحديد الموقع من السائق في أول توصيل.');
        onSave(newLocation);

      } catch (error: any) {
        alert('فشل إضافة العنوان: ' + (error.message || 'خطأ غير معروف'));
      }
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
          <h2 className="text-2xl font-bold mb-4 text-center text-amber-600">
            إضافة عنوان جديد لـ {customer.firstName} {customer.lastName}
          </h2>

          <div className="bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-500 rounded-lg p-3 mb-4">
            <p className="text-sm text-center">
              ⚠️ سيتم إنشاء العنوان بدون GPS<br />
              السائق سيضيف الموقع تلقائياً في أول توصيل
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              value={formData.locationName}
              onChange={(e) => setFormData({ ...formData, locationName: e.target.value })}
              placeholder="اسم العنوان (مثل: المنزل، العمل)"
              className="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
            />

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={formData.street}
                onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                placeholder="* الشارع"
                required
                className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
              />
              <input
                type="text"
                value={formData.building}
                onChange={(e) => setFormData({ ...formData, building: e.target.value })}
                placeholder="* المبنى"
                required
                className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={formData.floor}
                onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                placeholder="الطابق"
                className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
              />
              <input
                type="text"
                value={formData.apartment}
                onChange={(e) => setFormData({ ...formData, apartment: e.target.value })}
                placeholder="الشقة"
                className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
              />
            </div>

            <select
              value={formData.kind}
              onChange={(e) => setFormData({ ...formData, kind: e.target.value })}
              className="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
            >
              <option value="Home">منزل</option>
              <option value="Work">عمل</option>
              <option value="Other">أخرى</option>
            </select>

            <input
              type="text"
              value={formData.landmark}
              onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
              placeholder="علامة مميزة"
              className="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
            />

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isDefault}
                onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                className="w-4 h-4"
              />
              <span>جعله العنوان الافتراضي</span>
            </label>

            <div className="flex gap-3 pt-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-md"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="flex-1 px-4 py-2 bg-green-500 dark:bg-amber-600 text-white rounded-md font-semibold"
              >
                حفظ العنوان
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  };

  const CustomerSelectionModal: React.FC<{
    customers: Customer[];
    setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
    onSelect: (c: Customer) => void;
    onClose: () => void;
  }> = ({ customers, setCustomers, onSelect, onClose }) => {
    const [view, setView] = useState<'search' | 'form'>('search');
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState({
      phone: '',
      firstName: '',
      lastName: '',
      locationName: '',
      street: '',
      building: '',
      floor: '',
      apartment: '',
      landmark: '',
      kind: 'Home'
    });
    const filteredCustomers = customers.filter(
      c => c.phone.includes(searchTerm) || `${c.firstName} ${c.lastName}`.includes(searchTerm)
    );
    const handleSaveNewCustomer = async (e: React.FormEvent) => {
      e.preventDefault();
      try {
        const response = await customersApi.create({
          firstName: formData.firstName,
          lastName: formData.lastName,
          phone: formData.phone,
          locations: [{
            locationName: formData.locationName,
            zoneId: null,
            street: formData.street,
            building: formData.building,
            floor: formData.floor,
            apartment: formData.apartment,
            landmark: formData.landmark,
            latitude: null,
            longitude: null,
            kind: formData.kind,
            isDefault: true
          }]
        });
        const newCustomer: Customer = {
          id: response.data.id,
          firstName: response.data.first_name,
          lastName: response.data.last_name,
          phone: response.data.phone,
          locations: (response.data.locations || []).map((loc: any) => ({
            id: loc.id,
            locationName: loc.locationName || '',
            street: loc.street || '',
            building: loc.building || '',
            floor: loc.floor || '',
            apartment: loc.apartment || '',
            landmark: loc.landmark || '',
            latitude: loc.latitude,
            longitude: loc.longitude,
            kind: loc.kind || 'Home',
            isDefault: loc.isDefault || false
          }))
        };
        setCustomers(prev => [...prev, newCustomer]);
        onSelect(newCustomer);
      } catch (error: any) {
        alert('فشل إضافة العميل: ' + (error.response?.data?.error || 'خطأ غير معروف'));
      }
    };
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
          {view === 'search' && (
            <>
              <h2 className="text-2xl font-bold mb-4 text-gray-800 dark:text-amber-400">اختر عميل توصيل</h2>
              <div className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ابحث بالاسم أو رقم الهاتف..."
                  className="flex-grow p-2 border rounded dark:bg-gray-800 dark:border-gray-600"
                />
                <button
                  onClick={() => setView('form')}
                  className="px-4 py-2 bg-green-500 dark:bg-amber-600 text-white rounded-md font-semibold"
                >
                  عميل جديد
                </button>
              </div>
              <div className="space-y-2">
                {filteredCustomers.map(c => (
                  <button
                    key={c.id}
                    onClick={() => onSelect(c)}
                    className="w-full text-right p-3 bg-gray-100 dark:bg-gray-800 rounded-md hover:bg-blue-100 dark:hover:bg-gray-700"
                  >
                    <div className="font-bold">{c.firstName} {c.lastName}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">{c.phone}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-500">{c.locations.length} عنوان</div>
                  </button>
                ))}
              </div>
            </>
          )}
          {view === 'form' && (
            <>
              <h2 className="text-2xl font-bold mb-4 text-gray-800 dark:text-amber-400">إضافة عميل جديد</h2>
              <form onSubmit={handleSaveNewCustomer} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="* رقم الهاتف" required className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600 col-span-2" />
                  <input type="text" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} placeholder="* الاسم الأول" required className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                  <input type="text" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} placeholder="* الاسم الأخير" required className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                </div>
                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-2 text-gray-800 dark:text-white">العنوان الأول</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <input type="text" value={formData.locationName} onChange={(e) => setFormData({ ...formData, locationName: e.target.value })} placeholder="اسم العنوان (مثل: المنزل)" className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600 col-span-2" />
                    <input type="text" value={formData.street} onChange={(e) => setFormData({ ...formData, street: e.target.value })} placeholder="* الشارع" required className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                    <input type="text" value={formData.building} onChange={(e) => setFormData({ ...formData, building: e.target.value })} placeholder="* المبنى" required className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                    <input type="text" value={formData.floor} onChange={(e) => setFormData({ ...formData, floor: e.target.value })} placeholder="الطابق" className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                    <input type="text" value={formData.apartment} onChange={(e) => setFormData({ ...formData, apartment: e.target.value })} placeholder="الشقة" className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                    <select value={formData.kind} onChange={(e) => setFormData({ ...formData, kind: e.target.value })} className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600">
                      <option value="Home">منزل</option>
                      <option value="Work">عمل</option>
                      <option value="Other">أخرى</option>
                    </select>
                    <input type="text" value={formData.landmark} onChange={(e) => setFormData({ ...formData, landmark: e.target.value })} placeholder="علامة مميزة" className="p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setView('search')} className="flex-1 px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-md">عودة للبحث</button>
                  <button type="submit" className="flex-1 px-4 py-2 bg-green-500 dark:bg-amber-600 text-white rounded-md">حفظ واختيار</button>
                </div>
              </form>
            </>
          )}
          <button onClick={onClose} className="w-full mt-4 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">إغلاق</button>
        </div>
      </div>
    );
  };

  const ItemNotesModal: React.FC<{ item: OrderItem, onSave: (lineItemId: string, notes: string) => void, onClose: () => void }> = ({ item, onSave, onClose }) => {
    const [notes, setNotes] = useState(item.notes || '');
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-md w-full">
          <h2 className="text-xl font-bold mb-4 text-gray-800 dark:text-amber-400">إضافة ملاحظات لـ "{item.name}"</h2>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} className="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-600" />
          <div className="flex gap-2 mt-4">
            <button onClick={onClose} className="flex-1 px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-md">إلغاء</button>
            <button onClick={() => onSave(item.lineItemId, notes)} className="flex-1 px-4 py-2 bg-blue-500 dark:bg-amber-600 text-white rounded-md">حفظ</button>
          </div>
        </div>
      </div>
    );
  };

  const LocationSelectionModal: React.FC<{
    customer: Customer;
    onSelect: (location: CustomerLocation) => void;
    onClose: () => void;
    onAddNew: () => void;
  }> = ({ customer, onSelect, onClose, onAddNew }) => {
    // ✅ ADD: Track which location is currently selected
    const [tempSelectedLocation, setTempSelectedLocation] = useState<CustomerLocation | null>(
      customer.locations.find(loc => loc.isDefault) || null
    );

    const handleConfirm = () => {
      if (tempSelectedLocation) {
        onSelect(tempSelectedLocation);
        onClose();
      } else {
        alert('⚠️ يرجى اختيار عنوان');
      }
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
          <h2 className="text-2xl font-bold mb-4 text-center">
            اختر عنوان التوصيل لـ {customer.firstName} {customer.lastName}
          </h2>

          <div className="space-y-3 mb-4">
            {customer.locations.map((loc) => {
              const isSelected = tempSelectedLocation?.id === loc.id;
              const hasGPS = loc.latitude && loc.longitude;

              return (
                <div key={loc.id} className="relative">
                  <button
                    onClick={() => setTempSelectedLocation(loc)}
                    className={`w-full text-right p-4 rounded-lg border-2 transition ${isSelected
                      ? 'bg-blue-100 dark:bg-blue-900/30 border-blue-500 shadow-lg' // ✅ Selected state
                      : !hasGPS
                        ? 'bg-gray-100 dark:bg-gray-800 border-yellow-500 hover:border-yellow-600'
                        : 'bg-gray-100 dark:bg-gray-800 border-transparent hover:border-gray-400'
                      }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className="font-bold text-lg">
                        {loc.locationName || loc.kind}
                      </span>
                      <div className="flex gap-2">
                        {loc.isDefault && (
                          <span className="px-2 py-1 text-xs bg-green-500 text-white rounded-full">
                            افتراضي
                          </span>
                        )}
                        {hasGPS ? (
                          <span className="px-2 py-1 text-xs bg-green-500 text-white rounded-full">
                            📍 GPS ✓
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs bg-red-500 text-white rounded-full">
                            ⚠️ No GPS
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm">
                      {loc.street}, مبنى {loc.building}
                      {loc.floor && `, طابق ${loc.floor}`}
                      {loc.apartment && `, شقة ${loc.apartment}`}
                    </p>

                    {loc.landmark && (
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        علامة مميزة: {loc.landmark}
                      </p>
                    )}

                    {!hasGPS && (
                      <p className="text-xs text-red-600 dark:text-red-400 mt-2">
                        ⚠️ سيتم تحديد الموقع من السائق في أول توصيل
                      </p>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Add new location button */}
          <button
            onClick={onAddNew}
            className="w-full mb-3 px-4 py-3 bg-green-500 dark:bg-amber-600 text-white rounded-lg font-semibold hover:bg-green-600 transition"
          >
            + إضافة عنوان جديد لهذا العميل
          </button>

          {/* Action buttons */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-md hover:bg-gray-400 transition"
            >
              إلغاء
            </button>
            <button
              onClick={handleConfirm}
              disabled={!tempSelectedLocation}
              className={`flex-1 px-4 py-3 rounded-lg font-semibold transition ${tempSelectedLocation
                ? 'bg-blue-500 dark:bg-amber-600 text-white hover:bg-blue-600'
                : 'bg-gray-400 dark:bg-gray-600 text-gray-200 cursor-not-allowed'
                }`}
            >
              تأكيد الاختيار
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Quantity Input Modal with Numpad + Keyboard Support
  const QuantityInputModal: React.FC<{
    item: MenuItem;
    quantity: string;
    onQuantityChange: (qty: string) => void;
    onConfirm: () => void;
    onClose: () => void;
  }> = ({ item, quantity, onQuantityChange, onConfirm, onClose }) => {

    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-focus input when modal opens
    useEffect(() => {
      inputRef.current?.focus();
      //inputRef.current?.select(); // Select all text for easy replacement
    }, []);

    // Handle keyboard shortcuts
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onConfirm();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onConfirm, onClose]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      // Only allow numbers
      if (/^\d*$/.test(value)) {
        onQuantityChange(value || '1');
      }
    };

    const handleNumpadClick = (num: string) => {
      if (num === 'C') {
        onQuantityChange('1');
      } else if (num === '⌫') {
        onQuantityChange(quantity.length > 1 ? quantity.slice(0, -1) : '1');
      } else {
        const newQty = quantity === '1' ? num : quantity + num;
        onQuantityChange(newQty);
      }
      // Keep focus on input after numpad click
      inputRef.current?.focus();
    };

    const numpadButtons = [
      ['7', '8', '9'],
      ['4', '5', '6'],
      ['1', '2', '3'],
      ['C', '0', '⌫']
    ];

    return (
      <div className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-md w-full shadow-2xl">
          {/* Item Info */}
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-amber-400 mb-2">
              {item.name}
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300">
              {item.price.toFixed(2)} ج.م
            </p>
          </div>

          {/* Keyboard Input Field */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-gray-600 dark:text-gray-400 mb-2 text-center">
              الكمية (اكتب بالكيبورد أو استخدم الأرقام)
            </label>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              value={quantity}
              onChange={handleInputChange}
              className="w-full bg-gray-100 dark:bg-gray-900 rounded-xl p-6 text-center border-2 border-blue-500 dark:border-amber-500 text-5xl font-black text-blue-600 dark:text-amber-500 focus:outline-none focus:ring-4 focus:ring-blue-300 dark:focus:ring-amber-300"
              placeholder="1"
            />

            {/* Total Price */}
            <div className="mt-3 text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">الإجمالي</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-500">
                {(item.price * (parseInt(quantity) || 1)).toFixed(2)} ج.م
              </p>
            </div>
          </div>

          {/* Visual Numpad (optional, for touch screens) */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            {numpadButtons.flat().map((btn) => (
              <button
                key={btn}

                onClick={() => handleNumpadClick(btn)}
                type="button"
                className={`
                p-4 rounded-xl font-bold text-2xl transition-all transform active:scale-95
                ${btn === 'C' || btn === '⌫'
                    ? 'bg-red-500 hover:bg-red-600 text-white'
                    : 'bg-blue-500 dark:bg-amber-600 hover:bg-blue-600 dark:hover:bg-amber-700 text-white'
                  }
                shadow-md hover:shadow-lg
              `}
              >
                {btn}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onClose}
              type="button"
              className="px-6 py-3 bg-gray-300 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-xl font-bold hover:bg-gray-400 dark:hover:bg-gray-600 transition"
            >
              إلغاء (Esc)
            </button>
            <button
              onClick={onConfirm}
              type="button"
              className="px-6 py-3 bg-green-600 dark:bg-green-700 text-white rounded-xl font-bold hover:bg-green-700 dark:hover:bg-green-800 transition"
            >
              إضافة (Enter)
            </button>
          </div>
        </div>
      </div>
    );
  };



  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100 dark:bg-black">
        <div className="text-2xl text-gray-600 dark:text-gray-300">جاري التحميل...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100 dark:bg-black text-gray-900 dark:text-gray-100">
      {isTableModalOpen && <TableSelectionModal tables={allTables} onSelect={handleSelectTable} onClose={() => setTableModalOpen(false)} halls={halls} parkedOrders={parkedOrders} />}


      {isCustomerModalOpen && <CustomerSelectionModal customers={allCustomers} setCustomers={setAllCustomers} onSelect={handleSelectCustomer} onClose={() => setCustomerModalOpen(false)} />}
      {itemNotesModal?.isOpen && <ItemNotesModal item={itemNotesModal.item} onSave={handleUpdateNotes} onClose={() => setItemNotesModal(null)} />}
      {isLocationModalOpen && selectedCustomer && (
        <LocationSelectionModal
          customer={selectedCustomer}
          onSelect={(loc) => {
            setSelectedLocation(loc);
            setLocationModalOpen(false);
          }}
          onClose={() => setLocationModalOpen(false)}
          onAddNew={() => {
            setLocationModalOpen(false);
            setAddLocationModalOpen(true);
          }}
        />
      )}

      {isAddLocationModalOpen && selectedCustomer && (
        <AddLocationModal
          customer={selectedCustomer}
          onSave={(newLocation) => {
            // Add to customer's locations
            setSelectedCustomer({
              ...selectedCustomer,
              locations: [...selectedCustomer.locations, newLocation]
            });
            setSelectedLocation(newLocation);
            setAddLocationModalOpen(false);

            // Also update in allCustomers state
            setAllCustomers(allCustomers.map(c =>
              c.id === selectedCustomer.id
                ? { ...c, locations: [...c.locations, newLocation] }
                : c
            ));
          }}
          onClose={() => setAddLocationModalOpen(false)}
        />
      )}

      <div className="grid grid-cols-12 h-full">
        {/* Menu Section */}
        <div className="col-span-7 flex flex-col p-4 space-y-4 overflow-auto">
          {/* LEVEL 1: Main Groups */}
          <div className="flex space-x-2 space-x-reverse mb-3 overflow-x-auto pb-2">
            <button
              onClick={() => {
                setSelectedMainGroupId(null);
                setSelectedSubGroupId(null);
                setSelectedCategoryId(null); /* ✅ ADD THIS */
              }}
              className={`px-4 py-2 rounded-lg font-semibold transition whitespace-nowrap ${!selectedMainGroupId ? 'bg-blue-500 dark:bg-amber-500 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
            >
              الكل
            </button>
            {mainGroups.map(g => (
              <button
                key={g.id}
                onClick={() => {
                  setSelectedMainGroupId(g.id);
                  setSelectedSubGroupId(null);
                  setSelectedCategoryId(null); /* ✅ ADD THIS */
                }}
                className={`px-4 py-2 rounded-lg font-semibold transition whitespace-nowrap ${selectedMainGroupId === g.id ? 'bg-blue-500 dark:bg-amber-500 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
              >
                {g.name}
              </button>
            ))}
          </div>

          {/* LEVEL 2: Sub Groups */}
          {selectedMainGroupId && subGroupsFiltered.length > 0 && (
            <div className="flex space-x-2 space-x-reverse mb-3 overflow-x-auto pb-2">
              <button
                onClick={() => {
                  setSelectedSubGroupId(null);
                  setSelectedCategoryId(null); /* ✅ ADD THIS */
                }}
                className={`px-3 py-1 text-sm rounded-full font-semibold transition whitespace-nowrap ${!selectedSubGroupId ? 'bg-green-500 dark:bg-amber-600 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
              >
                الكل
              </button>
              {subGroupsFiltered.map(sg => (
                <button
                  key={sg.id}
                  onClick={() => {
                    setSelectedSubGroupId(sg.id);
                    setSelectedCategoryId(null); /* ✅ ADD THIS */
                  }}
                  className={`px-3 py-1 text-sm rounded-full font-semibold transition whitespace-nowrap ${selectedSubGroupId === sg.id ? 'bg-green-500 dark:bg-amber-600 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
                >
                  {sg.name}
                </button>
              ))}
            </div>
          )}

          {/* ✅ LEVEL 3: Categories - ADD THIS ENTIRE SECTION */}
          {selectedSubGroupId && categoriesFiltered.length > 0 && (
            <div className="flex space-x-2 space-x-reverse mb-3 overflow-x-auto pb-2">
              <button
                onClick={() => setSelectedCategoryId(null)}
                className={`px-3 py-1 text-sm rounded-full font-semibold transition whitespace-nowrap ${!selectedCategoryId ? 'bg-purple-500 dark:bg-purple-600 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
              >
                الكل
              </button>
              {categoriesFiltered.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-1 text-sm rounded-full font-semibold transition whitespace-nowrap ${selectedCategoryId === cat.id ? 'bg-purple-500 dark:bg-purple-600 text-white' : 'bg-gray-200 dark:bg-gray-800'}`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}


          {/* Menu Items Grid */}
          <div className="grid grid-cols-4 gap-3 flex-1 overflow-auto">
            {menuItems.map(item => (
              <button key={item.id} onClick={() => handleAddItem(item)} className="bg-white dark:bg-gray-900 rounded-lg shadow-md p-3 flex flex-col justify-between items-center text-center aspect-square hover:shadow-xl hover:scale-105 transform transition border dark:border-amber-800/50">
                <div className="font-semibold text-sm">{item.name}</div>
                <div className="text-lg font-bold text-blue-600 dark:text-amber-500">{item.price.toFixed(2)} ج.م</div>
              </button>
            ))}
          </div>
        </div>

        {/* Order Section */}
        <div className="col-span-5 bg-white dark:bg-gray-900 flex flex-col p-4 space-y-3 border-r dark:border-gray-800">
          {/* Header */}
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold dark:text-amber-400">نقطة البيع</h2>
            <button onClick={handleNavigateHome} className="p-2 rounded-full bg-blue-500 dark:bg-amber-600 text-white hover:scale-110 transition">
              <HomeIcon />
            </button>
          </div>

          {/* Sales Centers */}
          {/* Sales Centers */}
          <div className="grid grid-cols-3 gap-3">
            {/* Dine In */}
            <button
              onClick={() => handleSelectSalesCenter(SalesCenter.DineIn)}
              disabled={!!orderToEdit}
              className={`flex flex-col items-center justify-center p-4 rounded-xl transition shadow-sm border
                  ${activeSalesCenter === SalesCenter.DineIn
                  ? 'bg-blue-600 dark:bg-amber-600 text-white border-blue-700 dark:border-amber-700'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'}
                  ${!!orderToEdit ? 'opacity-50 cursor-not-allowed' : ''}
                `}
            >
              <TableIcon className="w-8 h-8 mb-2" />
              <span className="font-bold">صالة</span>
            </button>

            {/* Takeaway */}
            <button
              onClick={() => handleSelectSalesCenter(SalesCenter.Takeaway)}
              disabled={!!orderToEdit}
              className={`flex flex-col items-center justify-center p-4 rounded-xl transition shadow-sm border
                  ${activeSalesCenter === SalesCenter.Takeaway
                  ? 'bg-blue-600 dark:bg-amber-600 text-white border-blue-700 dark:border-amber-700'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'}
                  ${!!orderToEdit ? 'opacity-50 cursor-not-allowed' : ''}
                `}
            >
              <PosIcon className="w-8 h-8 mb-2" />
              <span className="font-bold">تيك أواي</span>
            </button>

            {/* Delivery */}
            <button
              onClick={() => handleSelectSalesCenter(SalesCenter.Delivery)}
              disabled={!!orderToEdit}
              className={`flex flex-col items-center justify-center p-4 rounded-xl transition shadow-sm border
                  ${activeSalesCenter === SalesCenter.Delivery
                  ? 'bg-blue-600 dark:bg-amber-600 text-white border-blue-700 dark:border-amber-700'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'}
                  ${!!orderToEdit ? 'opacity-50 cursor-not-allowed' : ''}
                `}
            >
              <DeliveryIcon className="w-8 h-8 mb-2" />
              <span className="font-bold">توصيل</span>
            </button>
          </div>

          {/* Selected Info */}
          <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm">
            {activeSalesCenter === SalesCenter.DineIn && (
              <div
                className="font-semibold cursor-pointer hover:text-blue-500 dark:hover:text-amber-400 transition"
                onClick={() => setTableModalOpen(true)}
              >
                {selectedTable ? `طاولة: ${selectedHall?.name} - ${selectedTable.name} (تغيير)` : 'الرجاء اختيار طاولة (اضغط هنا)'}
              </div>
            )}
            {activeSalesCenter === SalesCenter.Delivery && (
              <div className="text-sm text-gray-600 dark:text-gray-300 bg-blue-50 dark:bg-gray-700 p-2 rounded">
                {selectedCustomer && selectedLocation ? (
                  <div>
                    <div className="font-semibold">
                      {selectedCustomer.firstName} {selectedCustomer.lastName} - {selectedCustomer.phone}
                    </div>
                    <div className="text-xs mt-1">
                      📍 {selectedLocation.locationName || selectedLocation.kind} - {selectedLocation.street}, {selectedLocation.building}
                      {selectedLocation.latitude && selectedLocation.longitude && ' (GPS ✓)'}
                    </div>
                  </div>
                ) : (
                  'الرجاء اختيار عميل وعنوان'
                )}

                {/* Zone Selection */}
                <div className="mt-3 pt-2 border-t border-blue-200 dark:border-gray-600">
                  <label className="block text-xs font-bold mb-1">منطقة التوصيل</label>
                  <select
                    className="w-full p-2 rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-800 text-sm"
                    value={selectedZone?.id || ''}
                    onChange={(e) => {
                      const zoneId = parseInt(e.target.value);
                      const zone = zones?.find(z => Number(z.id) === zoneId);
                      setSelectedZone(zone || null);
                    }}
                  >
                    <option value="">-- اختر المنطقة (الافتراضي {DELIVERY_FEE} ج.م) --</option>
                    {zones?.map(z => (
                      <option key={z.id} value={z.id}>
                        {z.name} - {parseFloat(z.delivery_fee).toFixed(2)} ج.م
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {activeSalesCenter === SalesCenter.Takeaway && <div className="font-semibold">طلب تيك أواي</div>}
            {!activeSalesCenter && <div className="text-gray-500 dark:text-gray-400">اختر مركز البيع</div>}
          </div>

          {/* Order Items */}
          <div className="flex-1 overflow-auto space-y-2 bg-gray-50 dark:bg-gray-950 p-2 rounded-lg">
            {currentOrder.length === 0 ? (
              <div className="text-center text-gray-400 dark:text-gray-600 mt-10">الطلب فارغ</div>
            ) : (
              currentOrder.map(item => (
                <div key={item.lineItemId || item.id} className="bg-white dark:bg-gray-900 p-3 rounded-lg shadow space-y-1">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold flex-1">{item.name}</span>
                    <span className="font-bold text-blue-600 dark:text-amber-500">{(item.price * item.quantity).toFixed(2)} ج.م</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleUpdateQuantity(item.lineItemId, -1)} className="w-7 h-7 rounded-full bg-red-500 text-white font-bold text-lg flex items-center justify-center">-</button>
                      <span className="font-bold text-lg w-8 text-center">{item.quantity}</span>
                      <button onClick={() => handleUpdateQuantity(item.lineItemId, 1)} className="w-7 h-7 rounded-full bg-green-500 text-white font-bold text-lg flex items-center justify-center">+</button>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => setItemNotesModal({ item, isOpen: true })} className="text-gray-500 hover:text-blue-500 dark:hover:text-amber-400 p-1">
                        <NotesIcon />
                      </button>
                      <button onClick={() => handleRemoveItem(item.lineItemId)} className="text-gray-500 hover:text-red-500 p-1">
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                  {item.notes && <div className="text-xs text-gray-600 dark:text-gray-400 italic">ملاحظة: {item.notes}</div>}
                </div>
              ))
            )}
          </div>

          {/* Quantity Input - COMPACT VERSION */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-2 border border-gray-200 dark:border-gray-700">
            {/* Selected Item Display - Compact */}
            {selectedItem && (
              <div className="bg-green-50 dark:bg-green-900/20 rounded p-2 mb-2 border border-green-300 dark:border-green-700 flex justify-between items-center">
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{selectedItem.name}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">{selectedItem.price.toFixed(2)} ج.م</p>
                </div>
                <button
                  onClick={() => {
                    setSelectedItem(null);
                    setCurrentQuantity('1');
                  }}
                  className="text-red-500 hover:bg-red-100 dark:hover:bg-red-900/30 p-1 rounded ml-2"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Quantity Display - Compact */}
            <div className="bg-white dark:bg-gray-900 rounded p-2 mb-2 border border-blue-400 dark:border-amber-500">
              <p className="text-3xl font-black text-blue-600 dark:text-amber-500 text-center">
                {currentQuantity}
              </p>
              {selectedItem && (
                <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-1">
                  = {(selectedItem.price * parseInt(currentQuantity || '1')).toFixed(2)} ج.م
                </p>
              )}
            </div>

            {/* Numpad - Compact Grid */}
            <div className="grid grid-cols-5 gap-1">
              {/* Numbers 1-9 */}
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  onClick={() => {
                    setCurrentQuantity((prev) => {
                      const newQty = prev === '1' ? num.toString() : prev + num;
                      return newQty.slice(0, 3);
                    });
                  }}
                  className="p-2 rounded-lg font-bold text-lg bg-blue-500 dark:bg-amber-600 text-white hover:bg-blue-600 dark:hover:bg-amber-700 active:scale-95 transition"
                >
                  {num}
                </button>
              ))}

              {/* Zero - 2 columns */}
              <button
                onClick={() => {
                  setCurrentQuantity((prev) => {
                    if (prev === '1') return prev;
                    return (prev + '0').slice(0, 3);
                  });
                }}
                className="col-span-2 p-2 rounded-lg font-bold text-lg bg-blue-500 dark:bg-amber-600 text-white hover:bg-blue-600 dark:hover:bg-amber-700 active:scale-95 transition"
              >
                0
              </button>

              {/* Backspace */}
              <button
                onClick={() => setCurrentQuantity((prev) => (prev.length > 1 ? prev.slice(0, -1) : '1'))}
                className="p-2 rounded-lg font-bold text-sm bg-gray-400 dark:bg-gray-600 text-white hover:bg-gray-500 dark:hover:bg-gray-700 active:scale-95 transition"
              >
                ⌫
              </button>

              {/* Clear */}
              <button
                onClick={() => setCurrentQuantity('1')}
                className="p-2 rounded-lg font-bold text-sm bg-red-500 text-white hover:bg-red-600 active:scale-95 transition"
              >
                C
              </button>

              {/* Confirm Button - Full Width */}
              {selectedItem && (
                <button
                  onClick={handleConfirmSelection}
                  className="col-span-5 p-2 rounded-lg font-bold text-sm bg-green-600 dark:bg-green-700 text-white hover:bg-green-700 dark:hover:bg-green-800 active:scale-95 transition"
                >
                  ✓ إضافة
                </button>
              )}
            </div>

            <p className="text-xs text-center text-gray-400 dark:text-gray-500 mt-1">
              {selectedItem ? 'اضغط Enter للإضافة' : 'اختر منتج'}
            </p>
          </div>

          {/* Order Summary */}
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>المجموع الفرعي</span><span className="font-bold">{subtotal.toFixed(2)} ج.م</span></div>
            <div className="flex justify-between"><span>ضريبة القيمة المضافة ({(taxRate * 100).toFixed(0)}%)</span><span className="font-bold">{taxAmount.toFixed(2)} ج.م</span></div>
            {activeSalesCenter === SalesCenter.DineIn && <div className="flex justify-between"><span>خدمة الصالة ({(serviceChargeRate * 100).toFixed(0)}%)</span><span className="font-bold">{serviceCharge.toFixed(2)} ج.م</span></div>}
            {activeSalesCenter === SalesCenter.Delivery && <div className="flex justify-between"><span>رسوم التوصيل</span><span className="font-bold">{deliveryFee.toFixed(2)} ج.م</span></div>}
            <div className="flex justify-between pt-2 border-t dark:border-gray-700 text-lg font-bold">
              <span>الإجمالي</span>
              <span className="text-blue-600 dark:text-amber-500">{orderTotal.toFixed(2)} ج.م</span>
            </div>
          </div>

          {/* Payment Methods */}
          {/* Payment Methods */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setPaymentMethod('cash')}
              className={`p-4 rounded-xl font-bold transition flex items-center justify-center gap-2 border shadow-sm
                ${paymentMethod === 'cash'
                  ? 'bg-green-600 dark:bg-green-700 text-white border-green-700 ring-2 ring-green-400 dark:ring-green-900'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50'}`}
            >
              <span>💵</span>
              <span>كاش</span>
            </button>
            <button
              onClick={() => setPaymentMethod('card')}
              className={`p-4 rounded-xl font-bold transition flex items-center justify-center gap-2 border shadow-sm
                ${paymentMethod === 'card'
                  ? 'bg-indigo-600 dark:bg-indigo-700 text-white border-indigo-700 ring-2 ring-indigo-400 dark:ring-indigo-900'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50'}`}
            >
              <span>💳</span>
              <span>بطاقة / فيزا</span>
            </button>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            {renderActionButtons()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default POS;
