import React, { useState } from 'react';
import {
  Calendar,
  User,
  MapPin,
  Truck,
  DollarSign,
  Plus,
  CheckCircle,
  RefreshCw,
  Trash2,
  Clock,
  History,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';

// Canterbury Operational Delivery Zones Setup with Simulated Travel Times (One-Way in Minutes)
const DELIVERY_ZONES = [
  {
    id: 'zone_1',
    name: 'Zone 1: Local (Prebbleton, Lincoln, Rolleston)',
    fee: 65,
    travelTimeMins: 15,
  },
  {
    id: 'zone_2',
    name: 'Zone 2: Chch City Limits (Halswell, Hornby, Addington)',
    fee: 95,
    travelTimeMins: 25,
  },
  {
    id: 'zone_3',
    name: 'Zone 3: Outer Plains (Darfield, West Melton, Burnham)',
    fee: 140,
    travelTimeMins: 40,
  },
  {
    id: 'zone_4',
    name: 'Zone 4: Greater Canterbury (Rangiora, Kaiapoi, Ashburton)',
    fee: 195,
    travelTimeMins: 55,
  },
];

const INITIAL_CUSTOMERS = [
  {
    id: 'cust_1',
    name: 'Green by Nature',
    addresses: ['14 Springs Rd, Prebbleton', '88 Halswell Road, Halswell'],
  },
  {
    id: 'cust_2',
    name: 'Silverstone Landscaping',
    addresses: ['42 Lincoln Road, Addington'],
  },
];

const INITIAL_PRODUCTS = [
  { id: 'prod_1', name: 'Screened Soil', defaultPrice: 45 },
  { id: 'prod_2', name: 'Decorative Stone', defaultPrice: 85 },
  { id: 'prod_3', name: 'Bark Mulch', defaultPrice: 35 },
];

const FLEET_ASSETS = [
  { id: 'fleet_mini', name: 'Mini Truck (6t)', maxCapacity: 5 },
  { id: 'fleet_hino_rigid', name: 'Hino 700 Tipper (12t)', maxCapacity: 12 },
  {
    id: 'fleet_hino_combo',
    name: 'Hino 700 Truck & Trailer (30t)',
    maxCapacity: 28,
  },
];

// Helper functions for time calculations
const timeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  const [hrs, mins] = timeStr.split(':').map(Number);
  return hrs * 60 + mins;
};

const minutesToTime = (totalMins) => {
  const hrs = Math.floor(totalMins / 60)
    .toString()
    .padStart(2, '0');
  const mins = (totalMins % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}`;
};

export default function DeliveryScheduler() {
  const [activeTab, setActiveTab] = useState('schedule');
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [products] = useState(INITIAL_PRODUCTS);

  // Seed initial jobs with explicitly tracked busy windows
  const [schedule, setSchedule] = useState([
    {
      id: 'job_1',
      customerName: 'Green by Nature',
      address: '14 Springs Rd, Prebbleton',
      zoneName: 'Zone 1',
      productName: 'Screened Soil',
      volume: 24,
      assetId: 'fleet_hino_combo',
      truckName: 'Hino 700 Truck & Trailer (30t)',
      startTimeStr: '08:00',
      endTimeStr: '09:00',
      startTimeMins: 480, // 08:00
      endTimeMins: 540, // 09:00 (15m out, 15m back, 30m tip/wash)
      deliveryStatus: 'Pending',
      xeroStatus: 'Synced',
      total: 1316.75,
    },
  ]);

  // Form States
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [selectedAddress, setSelectedAddress] = useState('');
  const [isNewAddress, setIsNewAddress] = useState(false);
  const [newAddressText, setNewAddressText] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [volume, setVolume] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');

  const handleCustomerChange = (id) => {
    setSelectedCustomerId(id);
    setIsNewAddress(false);
    setNewAddressText('');
    if (id && id !== 'new') {
      const cust = customers.find((c) => c.id === id);
      if (cust && cust.addresses.length > 0)
        setSelectedAddress(cust.addresses[0]);
    }
  };

  const handleProductChange = (id) => {
    setSelectedProductId(id);
    const prod = products.find((p) => p.id === id);
    if (prod) setUnitPrice(prod.defaultPrice);
  };

  // Turnaround Calculations
  const UNLOAD_BUFFER_MINS = 30; // Time on-site tipping + returning to yard processing
  const currentVolume = parseFloat(volume) || 0;
  const currentPrice = parseFloat(unitPrice) || 0;

  const activeZone = DELIVERY_ZONES.find((z) => z.id === selectedZoneId);
  const cartageFee = activeZone ? activeZone.fee : 0;
  const travelTimeOneWay = activeZone ? activeZone.travelTimeMins : 0;
  const totalTurnaroundMins = travelTimeOneWay * 2 + UNLOAD_BUFFER_MINS;

  const selectedAsset = FLEET_ASSETS.find((a) => a.id === selectedAssetId);

  // 1. Structural Payload Validation
  const isOverweight =
    selectedAsset && currentVolume > selectedAsset.maxCapacity;

  // 2. Map-Routing Time Allocation Windows
  const proposedStartMins = timeToMinutes(deliveryTime);
  const proposedEndMins = proposedStartMins + totalTurnaroundMins;

  // 3. Real-Time Truck Availability Overlap Verification
  const bookingConflict =
    selectedAssetId &&
    deliveryTime &&
    schedule.find((job) => {
      // Only check active pending jobs for the same vehicle asset
      if (job.deliveryStatus !== 'Pending' || job.assetId !== selectedAssetId)
        return false;

      // Overlap math: Start A is less than End B AND End A is greater than Start B
      return (
        proposedStartMins < job.endTimeMins &&
        proposedEndMins > job.startTimeMins
      );
    });

  const productSubtotal = currentVolume * currentPrice;
  const netSubtotal = productSubtotal + cartageFee;
  const calcGst = netSubtotal * 0.15;
  const grandTotal = netSubtotal + calcGst;

  const handleScheduleJob = (e) => {
    e.preventDefault();

    if (isOverweight) return alert('Halt: Capacity overload detected.');
    if (bookingConflict) return alert('Halt: Vehicle double-booking detected.');

    let finalCustomerName = '';
    let finalAddress = '';
    let updatedCustomers = [...customers];

    if (isNewCustomer || selectedCustomerId === 'new') {
      if (!newCustomerName.trim()) return alert('Enter client name.');
      const newCustId = `cust_${Date.now()}`;
      finalCustomerName = newCustomerName.trim();
      finalAddress = newAddressText.trim() || 'Site Yard';
      updatedCustomers.push({
        id: newCustId,
        name: finalCustomerName,
        addresses: [finalAddress],
      });
      setCustomers(updatedCustomers);
    } else {
      const existingCust = customers.find((c) => c.id === selectedCustomerId);
      if (!existingCust) return alert('Select customer profile.');
      finalCustomerName = existingCust.name;
      if (isNewAddress) {
        if (!newAddressText.trim()) return alert('Enter site address.');
        finalAddress = newAddressText.trim();
        existingCust.addresses.push(finalAddress);
        setCustomers(updatedCustomers);
      } else {
        finalAddress = selectedAddress;
      }
    }

    const selectedProdObj = products.find((p) => p.id === selectedProductId);
    if (
      !selectedProdObj ||
      currentVolume <= 0 ||
      !selectedZoneId ||
      !selectedAssetId ||
      !deliveryTime
    ) {
      return alert('Complete all form configurations.');
    }

    const newJob = {
      id: `job_${Date.now()}`,
      customerName: finalCustomerName,
      address: finalAddress,
      zoneName: activeZone.name.split(':')[0],
      productName: selectedProdObj.name,
      volume: currentVolume,
      assetId: selectedAssetId,
      truckName: selectedAsset.name,
      startTimeStr: deliveryTime,
      endTimeStr: minutesToTime(proposedEndMins),
      startTimeMins: proposedStartMins,
      endTimeMins: proposedEndMins,
      productSubtotal: productSubtotal,
      cartageSubtotal: cartageFee,
      gst: calcGst,
      total: grandTotal,
      deliveryStatus: 'Pending',
      xeroStatus: 'Pending Sync',
    };

    setSchedule([newJob, ...schedule]);

    // Reset Form fields
    setVolume('');
    setSelectedAssetId('');
    setNewAddressText('');
    setIsNewAddress(false);
    setDeliveryTime('');
    setActiveTab('schedule');
  };

  const markAsCompleted = (id) => {
    setSchedule(
      schedule.map((job) =>
        job.id === id ? { ...job, deliveryStatus: 'Completed' } : job
      )
    );
  };

  const activeDeliveries = schedule.filter(
    (j) => j.deliveryStatus === 'Pending'
  );
  const completedDeliveries = schedule.filter(
    (j) => j.deliveryStatus === 'Completed'
  );

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-6 font-sans">
      <header className="mb-6 border-b border-slate-800 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Truck className="text-orange-500" /> Mainscape Logistics Console
          </h1>
          <p className="text-sm text-slate-400">
            Home Base Yard:{' '}
            <strong className="text-slate-200">1543 Springs Road</strong> |
            Auto-routing and Anti-overlap protection active.
          </p>
        </div>

        <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800 w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('create')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-md text-xs font-bold tracking-wide transition uppercase flex items-center justify-center gap-2 ${
              activeTab === 'create'
                ? 'bg-orange-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Book Delivery
          </button>
          <button
            onClick={() => setActiveTab('schedule')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-md text-xs font-bold tracking-wide transition uppercase flex items-center justify-center gap-2 relative ${
              activeTab === 'schedule'
                ? 'bg-orange-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" /> Active Manifest
            {activeDeliveries.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-mono">
                {activeDeliveries.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`flex-1 sm:flex-none px-4 py-2 rounded-md text-xs font-bold tracking-wide transition uppercase flex items-center justify-center gap-2 ${
              activeTab === 'completed'
                ? 'bg-orange-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Completed Log
          </button>
        </div>
      </header>

      {/* --- TAB 1: FORM WITH MAPS TIMELINE ALLOCATION --- */}
      {activeTab === 'create' && (
        <div className="max-w-xl mx-auto bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-xl space-y-5">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 border-b border-slate-700 pb-2">
            <Plus className="text-orange-500 w-5 h-5" /> Schedule New Outbound
            Run
          </h2>
          <form onSubmit={handleScheduleJob} className="space-y-4">
            {/* Customer & Address Blocks */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Customer Account
              </label>
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewCustomer(false);
                    setSelectedCustomerId('');
                  }}
                  className={`flex-1 py-1 px-2 text-xs font-semibold rounded ${
                    !isNewCustomer
                      ? 'bg-slate-600 text-white'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  Recall Existing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsNewCustomer(true);
                    setSelectedCustomerId('new');
                  }}
                  className={`flex-1 py-1 px-2 text-xs font-semibold rounded ${
                    isNewCustomer
                      ? 'bg-slate-600 text-white'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  + New Client
                </button>
              </div>
              {!isNewCustomer ? (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">-- Select Saved Profile --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="Landscaper name..."
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Delivery Site Address
              </label>
              {!isNewCustomer && selectedCustomerId && (
                <div className="flex gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setIsNewAddress(false)}
                    className={`text-xs py-0.5 px-2 rounded ${
                      !isNewAddress
                        ? 'bg-slate-600 text-white'
                        : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    Historical Sites
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsNewAddress(true)}
                    className={`text-xs py-0.5 px-2 rounded ${
                      isNewAddress
                        ? 'bg-slate-600 text-white'
                        : 'bg-slate-900 text-slate-400'
                    }`}
                  >
                    + Add New Address
                  </button>
                </div>
              )}
              {!isNewAddress && !isNewCustomer && selectedCustomerId ? (
                <select
                  value={selectedAddress}
                  onChange={(e) => setSelectedAddress(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                >
                  {customers
                    .find((c) => c.id === selectedCustomerId)
                    ?.addresses.map((addr, idx) => (
                      <option key={idx} value={addr}>
                        {addr}
                      </option>
                    ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="e.g., Springs Road Site, Prebbleton"
                  value={newAddressText}
                  onChange={(e) => setNewAddressText(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                Freight / Delivery Cartage Zone (Calculates Travel Time)
              </label>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-orange-300 font-medium focus:outline-none border-l-4 border-l-orange-500"
              >
                <option value="">
                  -- Map Radius From 1543 Springs Road --
                </option>
                {DELIVERY_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} [±{z.travelTimeMins} mins out]
                  </option>
                ))}
              </select>
            </div>

            {/* Product and Volume Specs */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Product Aggregate
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">-- Choose Cargo --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Payload Vol (m³)
                </label>
                <input
                  type="number"
                  placeholder="Volume"
                  value={volume}
                  onChange={(e) => setVolume(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                />
              </div>
            </div>

            {/* Configured Fleet Dropdowns */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Rate ($/m³ Excl)
                </label>
                <input
                  type="number"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Assign Truck
                </label>
                <select
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">-- Asset --</option>
                  {FLEET_ASSETS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Departure Time
                </label>
                <input
                  type="time"
                  value={deliveryTime}
                  onChange={(e) => setDeliveryTime(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none"
                />
              </div>
            </div>

            {/* --- LIVE MAPS ROUTING METRICS SUMMARY --- */}
            {selectedZoneId && deliveryTime && selectedAssetId && (
              <div className="bg-slate-950/60 border border-slate-700 p-3 rounded-lg space-y-1 text-xs">
                <span className="text-slate-400 uppercase tracking-wider font-bold text-[10px] block">
                  Estimated Allocation Matrix:
                </span>
                <div className="grid grid-cols-2 gap-1 font-mono text-slate-300">
                  <div>
                    Yard Departure:{' '}
                    <span className="text-white font-bold">{deliveryTime}</span>
                  </div>
                  <div>
                    Estimated Return:{' '}
                    <span className="text-orange-400 font-bold">
                      {minutesToTime(proposedEndMins)}
                    </span>
                  </div>
                  <div>
                    Transit Duration:{' '}
                    <span>{travelTimeOneWay * 2} mins (Rnd Trip)</span>
                  </div>
                  <div>
                    On-Site/Wash Buffer: <span>{UNLOAD_BUFFER_MINS} mins</span>
                  </div>
                </div>
              </div>
            )}

            {/* Overload Warning Box */}
            {isOverweight && (
              <div className="bg-red-950/80 border border-red-800 text-red-200 p-3 rounded-lg flex items-start gap-2.5 text-xs font-medium">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-red-400 block font-bold">
                    Payload Overload Warning!
                  </strong>
                  Volume exceeds structural capacity bounds for the selected
                  configuration. Up-scale truck asset or reduce volume.
                </div>
              </div>
            )}

            {/* --- BLOCKING WARNING: DOUBLE-BOOKING PREVENTED --- */}
            {bookingConflict && (
              <div className="bg-amber-950/90 border border-amber-700 text-amber-200 p-3 rounded-lg flex items-start gap-2.5 text-xs font-medium border-l-4 border-l-amber-500">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-400 block font-bold">
                    Scheduling Conflict Detected!
                  </strong>
                  The{' '}
                  <span className="text-white underline font-bold">
                    {selectedAsset?.name}
                  </span>{' '}
                  is already scheduled during this exact time slot.
                  <p className="mt-1 text-slate-300">
                    Conflict: Existing job occupies this asset until{' '}
                    <strong className="text-white">
                      {bookingConflict.endTimeStr}
                    </strong>
                    . Choose another truck or defer departure.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-slate-900 p-4 rounded border border-slate-700 font-mono text-xs space-y-2">
              <div className="flex justify-between text-slate-400">
                <span>Product Base Subtotal:</span>
                <span>${productSubtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-orange-400">
                <span>Cartage Transport Fee:</span>
                <span>+${cartageFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-white pt-1 border-t border-slate-800">
                <span> Invoice Total (Incl. GST):</span>
                <span className="text-emerald-400">
                  ${grandTotal.toFixed(2)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isOverweight || bookingConflict}
              className={`w-full font-bold py-2.5 px-4 rounded transition flex items-center justify-center gap-2 text-xs uppercase tracking-wider shadow-lg ${
                isOverweight || bookingConflict
                  ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-orange-600 hover:bg-orange-500 text-white'
              }`}
            >
              {bookingConflict ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              {bookingConflict
                ? 'Double Booking Blocked'
                : 'Deploy Secure Manifest'}
            </button>
          </form>
        </div>
      )}

      {/* --- TAB 2: ACTIVE MANIFEST --- */}
      {activeTab === 'schedule' && (
        <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-xl max-w-4xl mx-auto">
          <div className="flex justify-between items-center border-b border-slate-700 pb-3 mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Clock className="text-orange-500 w-5 h-5" /> Outbound Delivery
              Runs & Asset Windows
            </h2>
          </div>

          {activeDeliveries.length === 0 ? (
            <div className="text-center py-16 text-slate-500 space-y-2">
              <p>No active jobs pending on the dispatch line right now.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeDeliveries.map((job) => (
                <div
                  key={job.id}
                  className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col md:flex-row justify-between gap-4 hover:border-slate-700 transition"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="bg-slate-800 border border-slate-700 px-2 py-0.5 rounded text-xs font-mono text-orange-400 font-bold">
                        {job.startTimeStr} → {job.endTimeStr}
                      </span>
                      <h3 className="text-base font-bold text-white">
                        {job.customerName}
                      </h3>
                      <span className="bg-slate-900 text-slate-400 border border-slate-800 text-[10px] px-1.5 rounded font-mono uppercase">
                        {job.zoneName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 space-y-1 pl-1">
                      <p className="flex items-center gap-1 text-slate-400">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" /> Route:
                        1543 Springs Rd ⇌ {job.address}
                      </p>
                      <p>
                        <span className="text-slate-500">Truck Blockout:</span>{' '}
                        <span className="font-semibold text-orange-400">
                          {job.truckName}
                        </span>{' '}
                        | <span className="text-slate-500">Cargo:</span>{' '}
                        <span className="text-slate-100 font-medium">
                          {job.volume}m³ of {job.productName}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between items-end bg-slate-900 p-2.5 rounded border border-slate-800 min-w-[220px]">
                    <div className="text-right font-mono w-full">
                      <div className="text-[10px] text-slate-400">
                        Total (Incl. GST)
                      </div>
                      <div className="text-base font-bold text-emerald-400">
                        ${job.total.toFixed(2)}
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2 w-full justify-end">
                      <button
                        onClick={() => markAsCompleted(job.id)}
                        className="text-[11px] bg-orange-700 hover:bg-orange-600 text-white font-bold px-2 py-1 rounded transition flex items-center gap-1 flex-1 justify-center"
                      >
                        ✓ Complete Drop
                      </button>
                      <button
                        onClick={() =>
                          setSchedule(schedule.filter((j) => j.id !== job.id))
                        }
                        className="p-1 text-slate-600 hover:text-red-400 border border-slate-800 rounded hover:bg-slate-950"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- TAB 3: COMPLETED LOG --- */}
      {activeTab === 'completed' && (
        <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-xl max-w-4xl mx-auto">
          <div className="flex justify-between items-center border-b border-slate-700 pb-3 mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <History className="text-emerald-500 w-5 h-5" /> Completed
              Historical Deliveries
            </h2>
          </div>

          {completedDeliveries.length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <p>No historical runs listed in today's completed folder yet.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {completedDeliveries.map((job) => (
                <div
                  key={job.id}
                  className="bg-slate-950 border border-slate-900 rounded-lg p-4 flex flex-col md:flex-row justify-between gap-4 opacity-85"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-300">
                        {job.customerName}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400">
                      <MapPin className="w-3.5 h-3.5 inline text-slate-600" />{' '}
                      {job.address}
                    </p>
                    <p className="text-xs text-slate-500">
                      Completed using {job.truckName}
                    </p>
                  </div>
                  <div className="text-right font-mono min-w-[120px]">
                    <div className="text-sm font-bold text-slate-300">
                      ${job.total.toFixed(2)}
                    </div>
                    <span className="text-[10px] text-emerald-500 font-bold uppercase">
                      Paid/Archived
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
