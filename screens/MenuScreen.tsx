import React, { useState, useEffect } from 'react';
import { menu as menuApi } from '../utils/api';
import { MenuItem } from '../types';
import { PlusCircleIcon, EditIcon, TrashIcon } from '../components/icons';

const MenuScreen: React.FC = () => {
  const [mainCategories, setMainCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedMainId, setSelectedMainId] = useState(null);
  const [selectedSubId, setSelectedSubId] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isItemModalOpen, setItemModalOpen] = useState(false);
  const [isCategoryModalOpen, setCategoryModalOpen] = useState(false);
  const [isSubModalOpen, setSubModalOpen] = useState(false);
  const [isMainModalOpen, setMainModalOpen] = useState(false);

  const [editingItem, setEditingItem] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingSub, setEditingSub] = useState(null);
  const [editingMain, setEditingMain] = useState(null);

  useEffect(() => {
    fetchMenuData();
  }, []);

  const fetchMenuData = async () => {
    try {
      setLoading(true);
      const response = await menuApi.getHierarchy();
      if (response.data.success) {
        const hierarchy = response.data.data as any[];
        setMainCategories(hierarchy);

        const allSubs: any[] = [];
        const allCats: any[] = [];
        const allItems: MenuItem[] = [];

        hierarchy.forEach(main => {
          main.subCategories.forEach((sub: any) => {
            allSubs.push(sub);
            sub.categories.forEach((cat: any) => {
              allCats.push(cat);
              cat.items.forEach((it: any) => {
                allItems.push({
                  id: it.id,
                  name: it.name,
                  price: parseFloat(it.price),
                  categoryId: cat.id,
                  isAvailable: it.is_active,
                  printer: it.printer,
                  imageUrl: it.image_url,
                });
              });
            });
          });
        });

        setSubCategories(allSubs);
        setCategories(allCats);
        setItems(allItems);

        const firstMain = hierarchy[0];
        const firstSub = firstMain?.subCategories?.[0];
        const firstCat = firstSub?.categories?.[0];

        setSelectedMainId(firstMain?.id ?? null);
        setSelectedSubId(firstSub?.id ?? null);
        setSelectedCategoryId(firstCat?.id ?? null);
      }
    } catch (err) {
      console.error('Failed to fetch menu:', err);
    } finally {
      setLoading(false);
    }
  };

  // ==================== ITEM HANDLERS ====================
  const handleAddItem = () => {
    if (!selectedCategoryId) {
      alert('الرجاء اختيار فئة أولاً');
      return;
    }
    setEditingItem(null);
    setItemModalOpen(true);
  };

  const handleEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setItemModalOpen(true);
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الصنف؟')) return;
    try {
      await menuApi.deleteItem(itemId);
      alert('تم حذف الصنف بنجاح');
      await fetchMenuData();
    } catch (err: any) {
      console.error('Failed to delete item:', err);
      alert('فشل حذف الصنف');
    }
  };

  const handleSaveItem = async (itemData: MenuItem) => {
    try {
      // Map dummy ID -1 to null for backend
      const payloadCategoryId = itemData.categoryId === -1 ? null : itemData.categoryId;

      if (editingItem) {
        await menuApi.updateItem(itemData.id, {
          name: itemData.name,
          price: itemData.price,
          isActive: itemData.isAvailable,
          categoryId: payloadCategoryId,
        });
        alert('تم تحديث الصنف بنجاح');
      } else {
        await menuApi.addItem({
          name: itemData.name,
          price: itemData.price,
          categoryId: payloadCategoryId,
          printer: itemData.printer,
          imageUrl: itemData.imageUrl,
        });
        alert('تم إضافة الصنف بنجاح');
      }
      setItemModalOpen(false);
      await fetchMenuData();
    } catch (err: any) {
      console.error('Failed to save item:', err);
      // Detailed error message if foreign key fails (which means schema wasn't fixed)
      if (err.response?.data?.error) {
        alert(`فشل حفظ البيانات: ${err.response.data.error}`);
      } else {
        alert('فشل حفظ البيانات');
      }
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await menuApi.updateItem(item.id, {
        isActive: !item.isAvailable
      });
      setItems(items.map(i =>
        i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i
      ));
    } catch (err) {
      console.error('Failed to toggle availability:', err);
      alert('فشل تحديث الحالة');
    }
  };

  // ==================== CATEGORY HANDLERS ====================
  const handleAddCategory = () => {
    if (!selectedSubId) {
      alert('الرجاء اختيار مجموعة فرعية أولاً');
      return;
    }
    // Prevent adding to dummy "Uncategorized" sub-category
    if (selectedSubId === -1) {
      alert('لا يمكن إضافة فئات إلى المجموعة غير المصنفة');
      return;
    }
    setEditingCategory(null);
    setCategoryModalOpen(true);
  };

  const handleEditCategory = (cat: any) => {
    if (cat.id === -1) return; // Cannot edit dummy category
    setEditingCategory(cat);
    setCategoryModalOpen(true);
  };

  const handleDeleteCategory = async (cat: any) => {
    if (cat.id === -1) return; // Cannot delete dummy category
    if (!window.confirm('هل أنت متأكد من حذف هذه الفئة؟')) return;
    try {
      await menuApi.deleteCategory(cat.id);
      alert('تم حذف الفئة بنجاح');
      await fetchMenuData();
    } catch (err: any) {
      console.error('Failed to delete category:', err);
      alert('فشل حذف الفئة');
    }
  };

  const handleSaveCategory = async (name: string) => {
    try {
      if (editingCategory) {
        await menuApi.updateCategory(editingCategory.id, { name });
        alert('تم تحديث الفئة بنجاح');
      } else {
        await menuApi.createCategory({ name, subCategoryId: selectedSubId });
        alert('تم إضافة الفئة بنجاح');
      }
      setCategoryModalOpen(false);
      await fetchMenuData();
    } catch (err) {
      console.error('Failed to save category:', err);
      alert('فشل حفظ الفئة');
    }
  };

  // ==================== SUB CATEGORY HANDLERS ====================
  const handleAddSub = () => {
    if (!selectedMainId) {
      alert('الرجاء اختيار مجموعة رئيسية أولاً');
      return;
    }
    if (selectedMainId === -1) {
      alert('لا يمكن إضافة مجموعات فرعية إلى المجموعة غير المصنفة');
      return;
    }
    setEditingSub(null);
    setSubModalOpen(true);
  };

  const handleEditSub = (sub: any) => {
    if (sub.id === -1) return;
    setEditingSub(sub);
    setSubModalOpen(true);
  };

  const handleDeleteSub = async (sub: any) => {
    if (sub.id === -1) return;
    if (!window.confirm('هل أنت متأكد من حذف هذه المجموعة الفرعية؟')) return;
    try {
      await menuApi.deleteSubCategory(sub.id);
      alert('تم حذف المجموعة الفرعية بنجاح');
      await fetchMenuData();
    } catch (err: any) {
      console.error('Failed to delete sub category:', err);
      alert('فشل حذف المجموعة الفرعية');
    }
  };

  const handleSaveSub = async (name: string) => {
    try {
      if (editingSub) {
        await menuApi.updateSubCategory(editingSub.id, { name });
        alert('تم تحديث المجموعة الفرعية بنجاح');
      } else {
        await menuApi.createSubCategory({ name, mainCategoryId: selectedMainId });
        alert('تم إضافة المجموعة الفرعية بنجاح');
      }
      setSubModalOpen(false);
      await fetchMenuData();
    } catch (err) {
      console.error('Failed to save sub category:', err);
      alert('فشل حفظ المجموعة الفرعية');
    }
  };

  // ==================== MAIN CATEGORY HANDLERS ====================
  const handleAddMain = () => {
    setEditingMain(null);
    setMainModalOpen(true);
  };

  const handleEditMain = (main: any) => {
    if (main.id === -1) return;
    setEditingMain(main);
    setMainModalOpen(true);
  };

  const handleDeleteMain = async (main: any) => {
    if (main.id === -1) return;
    if (!window.confirm('هل أنت متأكد من حذف هذه المجموعة الرئيسية؟')) return;
    try {
      await menuApi.deleteMainCategory(main.id);
      alert('تم حذف المجموعة الرئيسية بنجاح');
      await fetchMenuData();
    } catch (err: any) {
      console.error('Failed to delete main category:', err);
      alert('فشل حذف المجموعة الرئيسية');
    }
  };

  const handleSaveMain = async (name: string) => {
    try {
      if (editingMain) {
        await menuApi.updateMainCategory(editingMain.id, { name });
        alert('تم تحديث المجموعة الرئيسية بنجاح');
      } else {
        await menuApi.createMainCategory({ name });
        alert('تم إضافة المجموعة الرئيسية بنجاح');
      }
      setMainModalOpen(false);
      await fetchMenuData();
    } catch (err) {
      console.error('Failed to save main category:', err);
      alert('فشل حفظ المجموعة الرئيسية');
    }
  };

  if (loading) {
    return (
      <div className="p-6 text-center text-lg text-white">
        جاري التحميل...
      </div>
    );
  }

  const visibleSubGroups = subCategories.filter(
    (sg: any) => Number(sg.main_category_id) === selectedMainId
  );
  const visibleCategories = categories.filter(
    (c: any) => Number(c.sub_category_id) === selectedSubId
  );
  const visibleItems = items.filter(
    (i: any) => i.categoryId === selectedCategoryId
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-amber-400">
          إدارة قائمة الطعام
        </h1>
      </div>

      {/* Four columns layout - RTL ORDER */}
      <div className="grid grid-cols-4 gap-4">
        {/* Main groups (FIRST from right) */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handleAddMain}
              className="text-amber-400 hover:text-amber-300"
              title="إضافة مجموعة رئيسية"
            >
              <PlusCircleIcon className="w-6 h-6" />
            </button>
            <h2 className="text-xl font-semibold text-white">المجموعات الرئيسية</h2>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {mainCategories.map((mg: any) => (
              <div
                key={mg.id}
                onClick={() => {
                  setSelectedMainId(mg.id);
                  const firstSub = subCategories.find(
                    (sg: any) => Number(sg.main_category_id) === mg.id
                  );
                  setSelectedSubId(firstSub?.id ?? null);
                  const firstCat = categories.find(
                    (c: any) => Number(c.sub_category_id) === firstSub?.id
                  );
                  setSelectedCategoryId(firstCat?.id ?? null);
                }}
                className={`w-full flex items-center justify-between text-right p-3 rounded-md text-lg cursor-pointer ${selectedMainId === mg.id
                  ? 'bg-amber-600 text-white'
                  : 'bg-gray-800 hover:bg-gray-700 text-white'
                  }`}
              >
                <div className="flex items-center space-x-2 space-x-reverse">
                  {mg.id !== -1 && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditMain(mg);
                        }}
                        className="text-green-400 hover:text-green-200"
                        title="تعديل"
                      >
                        <EditIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteMain(mg);
                        }}
                        className="text-red-400 hover:text-red-200"
                        title="حذف"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
                <span>{mg.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sub groups (SECOND from right) */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handleAddSub}
              disabled={!selectedMainId || selectedMainId === -1}
              className="text-amber-400 hover:text-amber-300 disabled:opacity-30"
              title="إضافة مجموعة فرعية"
            >
              <PlusCircleIcon className="w-6 h-6" />
            </button>
            <h2 className="text-xl font-semibold text-white">المجموعات الفرعية</h2>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {selectedMainId == null ? (
              <div className="text-gray-400 text-center py-8">
                اختر مجموعة رئيسية أولاً
              </div>
            ) : visibleSubGroups.length === 0 ? (
              <div className="text-gray-400 text-center py-8">
                لا توجد مجموعات فرعية
              </div>
            ) : (
              visibleSubGroups.map((sg: any) => (
                <div
                  key={sg.id}
                  onClick={() => {
                    setSelectedSubId(sg.id);
                    const firstCat = categories.find(
                      (c: any) => Number(c.sub_category_id) === sg.id
                    );
                    setSelectedCategoryId(firstCat?.id ?? null);
                  }}
                  className={`w-full flex items-center justify-between text-right p-3 rounded-md text-lg cursor-pointer ${selectedSubId === sg.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-gray-800 hover:bg-gray-700 text-white'
                    }`}
                >
                  <div className="flex items-center space-x-2 space-x-reverse">
                    {sg.id !== -1 && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditSub(sg);
                          }}
                          className="text-green-400 hover:text-green-200"
                          title="تعديل"
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSub(sg);
                          }}
                          className="text-red-400 hover:text-red-200"
                          title="حذف"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                  <span>{sg.name}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Categories (THIRD from right) */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handleAddCategory}
              disabled={!selectedSubId || selectedSubId === -1}
              className="text-amber-400 hover:text-amber-300 disabled:opacity-30"
              title="إضافة فئة"
            >
              <PlusCircleIcon className="w-6 h-6" />
            </button>
            <h2 className="text-xl font-semibold text-white">الفئات</h2>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {selectedSubId == null ? (
              <div className="text-gray-400 text-center py-8">
                اختر مجموعة فرعية أولاً
              </div>
            ) : visibleCategories.length === 0 ? (
              <div className="text-gray-400 text-center py-8">
                لا توجد فئات في هذه المجموعة
              </div>
            ) : (
              visibleCategories.map((cat: any) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`w-full flex items-center justify-between text-right p-3 rounded-md text-lg cursor-pointer ${selectedCategoryId === cat.id
                    ? 'bg-amber-600 text-white'
                    : 'bg-gray-800 hover:bg-gray-700 text-white'
                    }`}
                >
                  <div className="flex items-center space-x-2 space-x-reverse">
                    {cat.id !== -1 && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditCategory(cat);
                          }}
                          className="text-green-400 hover:text-green-200"
                          title="تعديل"
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCategory(cat);
                          }}
                          className="text-red-400 hover:text-red-200"
                          title="حذف"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                  <span>{cat.name}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Items (FOURTH/LEFT - last column) */}
        <div className="bg-gray-900 border border-gray-700 rounded-lg p-3">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handleAddItem}
              disabled={!selectedCategoryId}
              className="text-amber-400 hover:text-amber-300 disabled:opacity-30"
              title="إضافة صنف"
            >
              <PlusCircleIcon className="w-6 h-6" />
            </button>
            <h2 className="text-xl font-semibold text-white">الأصناف</h2>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto">
            {selectedCategoryId == null ? (
              <div className="text-gray-400 text-center py-8">
                اختر فئة لعرض الأصناف
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="text-gray-400 text-center py-8">
                لا توجد أصناف في هذه الفئة
              </div>
            ) : (
              visibleItems.map((item: any) => (
                <div
                  key={item.id}
                  className="w-full flex items-center justify-between text-right p-3 rounded-md bg-gray-800 hover:bg-gray-700 text-white"
                >
                  <div className="flex items-center space-x-2 space-x-reverse">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-semibold cursor-pointer ${item.isAvailable
                        ? 'bg-green-600 text-white'
                        : 'bg-red-600 text-white'
                        }`}
                      onClick={() => toggleAvailability(item)}
                    >
                      {item.isAvailable ? 'متاح' : 'غير متاح'}
                    </span>
                    <button
                      onClick={() => handleEditItem(item)}
                      className="text-green-400 hover:text-green-200"
                      title="تعديل"
                    >
                      <EditIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-red-400 hover:text-red-200"
                      title="حذف"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 text-right">
                    <div className="text-lg">{item.name}</div>
                    <div className="text-sm text-gray-400">
                      {item.price.toFixed(2)} ج.م
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {isItemModalOpen && (
        <MenuItemModal
          item={editingItem}
          categories={visibleCategories}
          onSave={handleSaveItem}
          onClose={() => setItemModalOpen(false)}
        />
      )}
      {isCategoryModalOpen && (
        <SimpleModal
          title={editingCategory ? 'تعديل الفئة' : 'إضافة فئة جديدة'}
          initialValue={editingCategory?.name || ''}
          onSave={handleSaveCategory}
          onClose={() => setCategoryModalOpen(false)}
        />
      )}
      {isSubModalOpen && (
        <SimpleModal
          title={editingSub ? 'تعديل المجموعة الفرعية' : 'إضافة مجموعة فرعية جديدة'}
          initialValue={editingSub?.name || ''}
          onSave={handleSaveSub}
          onClose={() => setSubModalOpen(false)}
        />
      )}
      {isMainModalOpen && (
        <SimpleModal
          title={editingMain ? 'تعديل المجموعة الرئيسية' : 'إضافة مجموعة رئيسية جديدة'}
          initialValue={editingMain?.name || ''}
          onSave={handleSaveMain}
          onClose={() => setMainModalOpen(false)}
        />
      )}
    </div>
  );
};

// Simple Modal for Main/Sub/Category
const SimpleModal: React.FC<{
  title: string;
  initialValue: string;
  onSave: (name: string) => void;
  onClose: () => void;
}> = ({ title, initialValue, onSave, onClose }) => {
  const [name, setName] = useState(initialValue);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('الرجاء إدخال الاسم');
      return;
    }
    onSave(name);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-96">
        <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">{title}</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              الاسم
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            />
          </div>
          <div className="flex justify-end space-x-2 space-x-reverse">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-500 text-white hover:bg-gray-600"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-amber-600 text-white hover:bg-amber-700"
            >
              حفظ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Menu Item Modal (existing)
const MenuItemModal: React.FC<{
  item: MenuItem | null;
  categories: any[];
  onSave: (item: MenuItem) => void;
  onClose: () => void;
}> = ({ item, categories, onSave, onClose }) => {
  const [formData, setFormData] = useState({
    name: item?.name || '',
    categoryId: item?.categoryId || categories[0]?.id || 0,
    price: item?.price || 0,
    printer: item?.printer || 'Kitchen',
    imageUrl: item?.imageUrl || '',
    isAvailable: item?.isAvailable ?? true
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ id: item?.id || 0, ...formData } as MenuItem);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-96 max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">
          {item ? 'تعديل الصنف' : 'إضافة صنف جديد'}
        </h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              اسم الصنف
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              الفئة
            </label>
            <select
              value={formData.categoryId}
              onChange={(e) => setFormData({ ...formData, categoryId: Number(e.target.value) })}
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              السعر (ج.م)
            </label>
            <input
              type="number"
              step="0.01"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) })}
              required
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            />
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
              الطابعة
            </label>
            <select
              value={formData.printer}
              onChange={(e) => setFormData({ ...formData, printer: e.target.value })}
              className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
            >
              <option value="Kitchen">المطبخ</option>
              <option value="Bar">البار</option>
              <option value="Dessert">الحلويات</option>
            </select>
          </div>
          <div className="flex justify-end space-x-2 space-x-reverse">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-gray-500 text-white hover:bg-gray-600"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-amber-600 text-white hover:bg-amber-700"
            >
              حفظ
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MenuScreen;
