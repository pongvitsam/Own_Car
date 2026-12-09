// Fuelio consumption formulas: mirrored in lib/car-logic.js (npm test source of truth).
function getFuelLogs_() {
  return getAllRowsAsObjects_(SHEET_NAMES.FUEL).map(function (r) {
    return {
      id: String(r.logId),
      vehicleId: String(r.vehicleId),
      date: formatDateCell_(r['วันที่']),
      fuelType: String(r.fuelType || 'oil'),
      odo: num_(r['ไมล์']),
      liters: num_(r['ลิตร']),
      pricePerLiter: num_(r['ราคา/ลิตร']),
      totalCost: num_(r['ราคารวม']),
      fullTank: bool_(r['เต็มถัง']),
      station: String(r['สถานี'] || '')
    };
  });
}

function getFuelLogsForVehicle_(vehicleId) {
  return getFuelLogs_().filter(function (l) {
    return l.vehicleId === String(vehicleId);
  });
}

function saveFuelLog(data) {
  try {
    var vehicleId = data.vehicleId;
    var odo = parseInt(data.odo, 10);
    // Editing an existing row, or back-filling an earlier date, must not be compared
    // with the vehicle's latest odometer (the app already validates neighbours by date).
    var isUpdate = !!data.id && getAllRowsAsObjects_(SHEET_NAMES.FUEL).some(function (r) {
      return String(r.logId) === String(data.id);
    });
    if (!isUpdate) {
      var lastOdo = getOdometerBeforeDate_(vehicleId, data.date);
      if (odo < lastOdo) {
        return { success: false, error: 'ระยะไมล์ปัจจุบันน้อยกว่าระยะล่าสุดของรถ!' };
      }
    }

    var logId = data.id || generateId_('FUEL');
    upsertRow_(SHEET_NAMES.FUEL, 'logId', logId, {
      logId: logId,
      vehicleId: vehicleId,
      'วันที่': data.date || getBangkokToday_(),
      fuelType: data.fuelType || 'oil',
      'ไมล์': odo,
      'ลิตร': num_(data.liters),
      'ราคา/ลิตร': num_(data.pricePerLiter),
      'ราคารวม': num_(data.totalCost),
      'เต็มถัง': data.fullTank ? 'TRUE' : 'FALSE',
      'สถานี': data.station || ''
    });

    return { success: true, logId: logId, vehicleId: vehicleId };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

function deleteFuelLog(logId) {
  try {
    var rows = getAllRowsAsObjects_(SHEET_NAMES.FUEL);
    var existing = rows.find(function (r) { return String(r.logId) === String(logId); });
    if (!existing) {
      return { success: true, logId: logId, alreadyDeleted: true }; // idempotent
    }
    deleteRowById_(SHEET_NAMES.FUEL, 'logId', logId);
    return { success: true, logId: logId, vehicleId: String(existing.vehicleId) };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

// Highest odometer among entries dated strictly before `date` (all entries when no date).
function getOdometerBeforeDate_(vehicleId, date) {
  var max = 0;
  var consider = function (r) {
    if (String(r.vehicleId) !== String(vehicleId)) return;
    var d = formatDateCell_(r['วันที่']);
    if (date && d && d >= date) return;
    max = Math.max(max, num_(r['ไมล์']));
  };
  getAllRowsAsObjects_(SHEET_NAMES.MAINTENANCE).forEach(consider);
  getAllRowsAsObjects_(SHEET_NAMES.FUEL).forEach(consider);
  return max;
}
