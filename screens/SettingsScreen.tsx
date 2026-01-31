import { useLang } from '../i18n';


import React, { useState } from 'react';
import { SunIcon, MoonIcon } from '../components/icons';
import { SalesCenter } from '../types';
import { settings as settingsApi } from '../utils/api'; // Import API

interface SettingsScreenProps {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ theme, toggleTheme }) => {
  const { lang, setLang } = useLang();
  const [language, setLanguage] = useState(lang);
  const [printDeliveryInvoice, setPrintDeliveryInvoice] = useState(true);

  // Dynamic Settings State
  const [taxRate, setTaxRate] = useState('14');
  const [serviceCharge, setServiceCharge] = useState('12');

  // Fetch settings on mount
  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await settingsApi.getAll();
        if (response.data.success) {
          const data = response.data.data;
          if (data.tax_rate) setTaxRate(data.tax_rate);
          if (data.service_charge) setServiceCharge(data.service_charge);
        }
      } catch (err) {
        console.error("Failed to fetch settings", err);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    try {
      await settingsApi.updateBatch({
        tax_rate: taxRate,
        service_charge: serviceCharge
      });
      alert('تم حفظ الإعدادات بنجاح');
    } catch (err) {
      alert('فشل حفظ الإعدادات');
      console.error(err);
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-4xl font-bold mb-8 text-gray-800 dark:text-amber-400">الإعدادات العامة</h1>

      <div className="space-y-8">
        {/* Restaurant Info */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded-lg shadow border dark:border-amber-800/50">
          <h2 className="text-2xl font-bold mb-4 border-b pb-2 dark:border-gray-700 dark:text-amber-500">بيانات المطعم</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">اسم المطعم</label>
              <input type="text" defaultValue="مطعم الأصالة" className="mt-1 block w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm dark:bg-gray-800 focus:ring-amber-500 focus:border-amber-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">رقم الهاتف</label>
              <input type="text" defaultValue="920012345" className="mt-1 block w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm dark:bg-gray-800 focus:ring-amber-500 focus:border-amber-500" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">شعار المطعم (PNG)</label>
              <input type="file" accept=".png" className="mt-1 block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-amber-900/50 dark:file:text-amber-300 dark:hover:file:bg-amber-900" />
            </div>
          </div>
        </div>

        {/* System Settings */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded-lg shadow border dark:border-amber-800/50">
          <h2 className="text-2xl font-bold mb-4 border-b pb-2 dark:border-gray-700 dark:text-amber-500">إعدادات النظام</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium">الوضع الداكن</span>
              <button onClick={toggleTheme} className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-amber-400">
                {theme === 'light' ? <MoonIcon className="w-6 h-6" /> : <SunIcon className="w-6 h-6" />}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium">اللغة</span>
              <select value={language} onChange={(e) => { setLanguage(e.target.value as any); setLang(e.target.value as any); }} className="p-2 border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-800">
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-lg font-medium">طباعة فاتورة التوصيل عند إتمام الطلب</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={printDeliveryInvoice} onChange={() => setPrintDeliveryInvoice(!printDeliveryInvoice)} className="sr-only peer" />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-amber-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-600"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Financial Settings (NEW) */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded-lg shadow border dark:border-amber-800/50">
          <h2 className="text-2xl font-bold mb-4 border-b pb-2 dark:border-gray-700 dark:text-amber-500">الإعدادات المالية</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">نسبة الضريبة (%)</label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="mt-1 block w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm dark:bg-gray-800 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">نسبة خدمة الصالة (%)</label>
              <input
                type="number"
                value={serviceCharge}
                onChange={(e) => setServiceCharge(e.target.value)}
                className="mt-1 block w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm dark:bg-gray-800 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Sales Centers */}
        <div className="bg-white dark:bg-gray-900 p-6 rounded-lg shadow border dark:border-amber-800/50">
          <h2 className="text-2xl font-bold mb-4 border-b pb-2 dark:border-gray-700 dark:text-amber-500">مراكز البيع</h2>
          <div className="space-y-3">
            {Object.values(SalesCenter).map(center => (
              <div key={center} className="flex items-center justify-between">
                <span className="text-lg">{center}</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-amber-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-amber-600"></div>
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button onClick={handleSave} className="bg-blue-600 dark:bg-amber-600 text-white font-bold py-3 px-8 rounded-lg shadow-md hover:bg-blue-700 dark:hover:bg-amber-700 transition">
            حفظ التغييرات
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsScreen;