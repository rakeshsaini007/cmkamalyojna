/**
 * Google Apps Script Backend for CMKAMAL EHRMS Data Portal
 *
 * Instructions:
 * 1. Open your Google Spreadsheet containing the "Master" and "Data" sheets.
 * 2. Go to Extensions -> Apps Script.
 * 3. Replace the contents of Code.gs with this entire file.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set "Execute as" = Me, and "Who has access" = Anyone.
 * 6. Copy the generated Web App URL and paste it into src/config.ts (APPS_SCRIPT_URL).
 */

var MASTER_SHEET_NAME = "Master";
var DATA_SHEET_NAME = "Data";
var APPLICATION_PREFIX = "CMKAMAL";
var APPLICATION_DIGITS = 13;
var TIMEZONE = "Asia/Kolkata";
var ADMIN_REPORT_PASSWORD = "Admin@2027";

var HEADERS = {
  EHRMS: "कर्मचारी का EHRMS कोड",
  EMPLOYEE_NAME: "EMPLOYEE NAME",
  DESIGNATION: "पदनाम",
  WORKPLACE: "कार्यरत स्थल का नाम",
  NYAY_PANCHAYAT: "न्याय पंचायत",
  MOBILE: "मोबाईल नं०",
  TOTAL_APPLICATIONS: "किए गए कुल आवेदन",
  APPLICANT_NAME: "आवेदिका का नाम",
  APPLICATION_NO: "आवेदन संख्या",
  TIMESTAMP: "TIMESTAMP"
};

function normalizeHeader(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeApplicationNo(value) {
  return String(value || "").replace(/\s+/g, "").toUpperCase();
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getHeaderMap(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return {};
  var headerRow = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var map = {};
  for (var i = 0; i < headerRow.length; i++) {
    var norm = normalizeHeader(headerRow[i]);
    if (norm) {
      map[norm] = i;
      map[norm.toUpperCase()] = i;
    }
  }
  return map;
}

function findColumnIndex(headerMap, primaryName, aliases) {
  var candidates = [primaryName].concat(aliases || []);
  for (var i = 0; i < candidates.length; i++) {
    var norm = normalizeHeader(candidates[i]);
    if (headerMap[norm] !== undefined) return headerMap[norm];
    if (headerMap[norm.toUpperCase()] !== undefined) return headerMap[norm.toUpperCase()];
  }
  return -1;
}

function getMasterColumns(masterSheet) {
  var map = getHeaderMap(masterSheet);
  return {
    ehrms: findColumnIndex(map, HEADERS.EHRMS, ["EHRMS CODE", "EHRMS"]),
    employeeName: findColumnIndex(map, HEADERS.EMPLOYEE_NAME, ["कर्मचारी का नाम"]),
    designation: findColumnIndex(map, HEADERS.DESIGNATION, ["DESIGNATION"]),
    workPlace: findColumnIndex(map, HEADERS.WORKPLACE, ["WORKPLACE", "SCHOOL NAME"]),
    nyayPanchayat: findColumnIndex(map, HEADERS.NYAY_PANCHAYAT, ["NYAY PANCHAYAT"]),
    mobile: findColumnIndex(map, HEADERS.MOBILE, ["मोबाइल नं०", "MOBILE", "MOBILE NO"]),
    totalApplications: findColumnIndex(map, HEADERS.TOTAL_APPLICATIONS, [
      "TOTAL APPLICATIONS",
      "TOTAL APPLICATION",
      "कुल आवेदन",
      "TOTAL"
    ])
  };
}

function ensureMasterTotalColumn(masterSheet) {
  var cols = getMasterColumns(masterSheet);
  if (cols.totalApplications === -1) {
    var nextCol = Math.max(1, masterSheet.getLastColumn() + 1);
    var headerCell = masterSheet.getRange(1, nextCol);
    headerCell.setValue(HEADERS.TOTAL_APPLICATIONS);
    headerCell.setFontWeight("bold");
    cols.totalApplications = nextCol - 1;
  }
  return cols;
}

function ensureDataHeaders(dataSheet) {
  var standardHeaders = [
    HEADERS.EHRMS,
    HEADERS.EMPLOYEE_NAME,
    HEADERS.DESIGNATION,
    HEADERS.WORKPLACE,
    HEADERS.NYAY_PANCHAYAT,
    HEADERS.MOBILE,
    HEADERS.APPLICANT_NAME,
    HEADERS.APPLICATION_NO,
    HEADERS.TIMESTAMP
  ];

  if (dataSheet.getLastColumn() === 0) {
    dataSheet.getRange(1, 1, 1, standardHeaders.length).setValues([standardHeaders]);
    dataSheet.getRange(1, 1, 1, standardHeaders.length).setFontWeight("bold");
  } else {
    var map = getHeaderMap(dataSheet);
    var tsIdx = findColumnIndex(map, HEADERS.TIMESTAMP, ["Timestamp", "CREATED AT", "दिनांक एवं समय"]);
    if (tsIdx === -1) {
      var nextCol = dataSheet.getLastColumn() + 1;
      var tsCell = dataSheet.getRange(1, nextCol);
      tsCell.setValue(HEADERS.TIMESTAMP);
      tsCell.setFontWeight("bold");
    }
  }

  var updatedMap = getHeaderMap(dataSheet);
  return {
    ehrms: findColumnIndex(updatedMap, HEADERS.EHRMS, ["EHRMS CODE", "EHRMS"]),
    employeeName: findColumnIndex(updatedMap, HEADERS.EMPLOYEE_NAME, ["कर्मचारी का नाम"]),
    designation: findColumnIndex(updatedMap, HEADERS.DESIGNATION, ["DESIGNATION"]),
    workPlace: findColumnIndex(updatedMap, HEADERS.WORKPLACE, ["WORKPLACE", "SCHOOL NAME"]),
    nyayPanchayat: findColumnIndex(updatedMap, HEADERS.NYAY_PANCHAYAT, ["NYAY PANCHAYAT"]),
    mobile: findColumnIndex(updatedMap, HEADERS.MOBILE, ["मोबाइल नं०", "MOBILE", "MOBILE NO"]),
    applicantName: findColumnIndex(updatedMap, HEADERS.APPLICANT_NAME, ["APPLICANT NAME"]),
    applicationNo: findColumnIndex(updatedMap, HEADERS.APPLICATION_NO, ["APPLICATION NO"]),
    timestamp: findColumnIndex(updatedMap, HEADERS.TIMESTAMP, ["Timestamp", "CREATED AT", "दिनांक एवं समय"])
  };
}

function findMasterEmployee(masterSheet, ehrmsCode) {
  var cols = getMasterColumns(masterSheet);
  if (cols.ehrms === -1) {
    throw new Error("Could not find '" + HEADERS.EHRMS + "' column in Master sheet.");
  }

  var lastRow = masterSheet.getLastRow();
  if (lastRow < 2) return null;

  var values = masterSheet.getRange(2, 1, lastRow - 1, masterSheet.getLastColumn()).getDisplayValues();
  var target = String(ehrmsCode || "").trim();

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var rowEhrms = String(row[cols.ehrms] || "").trim();
    if (rowEhrms && rowEhrms === target) {
      return {
        rowIndex: i + 2,
        ehrmsCode: rowEhrms,
        employeeName: cols.employeeName !== -1 ? String(row[cols.employeeName] || "").trim() : "",
        designation: cols.designation !== -1 ? String(row[cols.designation] || "").trim() : "",
        workPlace: cols.workPlace !== -1 ? String(row[cols.workPlace] || "").trim() : "",
        nyayPanchayat: cols.nyayPanchayat !== -1 ? String(row[cols.nyayPanchayat] || "").trim() : "",
        mobile: cols.mobile !== -1 ? String(row[cols.mobile] || "").trim() : ""
      };
    }
  }
  return null;
}

function updateMasterTotalForUser(masterSheet, dataSheet, dataCols, ehrmsCode, masterRowIndex) {
  var masterCols = ensureMasterTotalColumn(masterSheet);
  var target = String(ehrmsCode || "").trim();
  var count = 0;

  var dataLastRow = dataSheet.getLastRow();
  if (dataLastRow >= 2 && dataCols.ehrms !== -1) {
    var ehrmsValues = dataSheet.getRange(2, dataCols.ehrms + 1, dataLastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < ehrmsValues.length; i++) {
      if (String(ehrmsValues[i][0] || "").trim() === target) {
        count++;
      }
    }
  }

  var resolvedMasterRow = masterRowIndex;
  if (!resolvedMasterRow || resolvedMasterRow < 2) {
    var found = findMasterEmployee(masterSheet, target);
    if (!found) return count;
    resolvedMasterRow = found.rowIndex;
  }

  var targetCell = masterSheet.getRange(resolvedMasterRow, masterCols.totalApplications + 1);
  targetCell.setNumberFormat("0");
  targetCell.setValue(count);
  return count;
}

/**
 * Adds a custom menu button in Google Sheets when the spreadsheet is opened.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("⭐ CMKAMAL TOOLS")
    .addItem("🔄 Update Total Applications (Master)", "syncAllMasterTotalsWithAlert")
    .addSeparator()
    .addItem("⚠️ Check Duplicate आवेदन संख्या", "checkDuplicateApplicationNosWithAlert")
    .addToUi();
}

/**
 * Prevents entering duplicate 'आवेदन संख्या' directly inside the Data sheet.
 */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sheet = e.range.getSheet();
    if (!sheet || sheet.getName() !== DATA_SHEET_NAME) return;
    if (e.range.getRow() < 2) return;
    if (e.range.getNumRows() > 1 || e.range.getNumColumns() > 1) return;

    var dataCols = getHeaderMap(sheet);
    var appNoIdx = findColumnIndex(dataCols, HEADERS.APPLICATION_NO, ["APPLICATION NO"]);
    if (appNoIdx === -1) return;

    if (e.range.getColumn() !== appNoIdx + 1) return;

    var newVal = normalizeApplicationNo(e.value);
    if (!newVal) return;

    if (isApplicationNoDuplicate(sheet, { applicationNo: appNoIdx }, newVal, e.range.getRow())) {
      e.range.setValue(e.oldValue !== undefined ? e.oldValue : "");
      SpreadsheetApp.getUi().alert(
        "Duplicate आवेदन संख्या",
        "आवेदन संख्या '" + newVal + "' पहले से मौजूद है।\nNo two आवेदन संख्या can be the same. Previous value restored.",
        SpreadsheetApp.getUi().ButtonSet.OK
      );
    }
  } catch (err) {
    // Ignore trigger UI errors in headless contexts
  }
}

/**
 * Scans the Data sheet for duplicate 'आवेदन संख्या', highlights them in light red,
 * and shows a summary dialog.
 */
function checkDuplicateApplicationNosWithAlert() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var dataSheet = ss.getSheetByName(DATA_SHEET_NAME);

  if (!dataSheet) {
    ui.alert("Error", "Sheet '" + DATA_SHEET_NAME + "' not found.", ui.ButtonSet.OK);
    return;
  }

  var dataCols = ensureDataHeaders(dataSheet);
  var lastRow = dataSheet.getLastRow();
  if (lastRow < 2 || dataCols.applicationNo === -1) {
    ui.alert("Duplicate Check", "No records found in Data sheet.", ui.ButtonSet.OK);
    return;
  }

  var appRange = dataSheet.getRange(2, dataCols.applicationNo + 1, lastRow - 1, 1);
  var values = appRange.getDisplayValues();
  var backgrounds = appRange.getBackgrounds();
  var counts = {};

  for (var i = 0; i < values.length; i++) {
    var norm = normalizeApplicationNo(values[i][0]);
    if (norm) {
      counts[norm] = (counts[norm] || 0) + 1;
    }
  }

  var duplicateList = [];
  var duplicateRows = 0;
  var newBackgrounds = [];

  for (var r = 0; r < values.length; r++) {
    var valNorm = normalizeApplicationNo(values[r][0]);
    if (valNorm && counts[valNorm] > 1) {
      newBackgrounds.push(["#FEE2E2"]);
      duplicateRows++;
      if (duplicateList.indexOf(valNorm) === -1) {
        duplicateList.push(valNorm);
      }
    } else {
      newBackgrounds.push([backgrounds[r][0] === "#FEE2E2" ? "#FFFFFF" : backgrounds[r][0]]);
    }
  }

  appRange.setBackgrounds(newBackgrounds);

  if (duplicateRows === 0) {
    ui.alert(
      "No Duplicates Found",
      "All 'आवेदन संख्या' entries in Data sheet are unique.",
      ui.ButtonSet.OK
    );
  } else {
    var preview = duplicateList.slice(0, 15).join("\n");
    var extra = duplicateList.length > 15 ? "\n...and " + (duplicateList.length - 15) + " more" : "";
    ui.alert(
      "Duplicates Found (" + duplicateRows + " rows)",
      "Duplicate 'आवेदन संख्या' cells have been highlighted in red:\n\n" + preview + extra,
      ui.ButtonSet.OK
    );
  }
}

/**
 * Assign this function to a Drawing button inside the "Master" sheet
 * (Insert -> Drawing -> Save and Close -> click 3 dots -> Assign script -> syncAllMasterTotalsWithAlert)
 * or run it from the "CMKAMAL Tools" menu.
 */
function syncAllMasterTotalsWithAlert() {
  var ui = SpreadsheetApp.getUi();
  try {
    var result = syncAllMasterTotals();
    ui.alert(
      "Updated Successfully",
      "Updated 'किए गए कुल आवेदन' for " + result.updatedRows + " employee(s) in Master sheet.\nTotal applications counted: " + result.totalApplicationsCount,
      ui.ButtonSet.OK
    );
  } catch (err) {
    ui.alert(
      "Update Failed",
      err && err.message ? err.message : String(err),
      ui.ButtonSet.OK
    );
  }
}

/**
 * Run this function once manually from the Apps Script Editor
 * (or call ?action=syncTotals) to backfill 'किए गए कुल आवेदन' for all existing users.
 */
function syncAllMasterTotals() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var masterSheet = ss.getSheetByName(MASTER_SHEET_NAME);
  var dataSheet = ss.getSheetByName(DATA_SHEET_NAME);

  if (!masterSheet) {
    throw new Error("Sheet '" + MASTER_SHEET_NAME + "' not found.");
  }
  if (!dataSheet) {
    throw new Error("Sheet '" + DATA_SHEET_NAME + "' not found.");
  }

  var dataCols = ensureDataHeaders(dataSheet);
  var masterCols = ensureMasterTotalColumn(masterSheet);
  if (masterCols.ehrms === -1) {
    throw new Error("Could not find '" + HEADERS.EHRMS + "' column in Master sheet.");
  }

  var counts = {};
  var totalApplicationsCount = 0;
  var dataLastRow = dataSheet.getLastRow();
  if (dataLastRow >= 2 && dataCols.ehrms !== -1) {
    var dataEhrmsVals = dataSheet.getRange(2, dataCols.ehrms + 1, dataLastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < dataEhrmsVals.length; i++) {
      var code = String(dataEhrmsVals[i][0] || "").trim();
      if (code) {
        counts[code] = (counts[code] || 0) + 1;
        totalApplicationsCount++;
      }
    }
  }

  var masterLastRow = masterSheet.getLastRow();
  if (masterLastRow < 2) {
    return { updatedRows: 0, totalApplicationsCount: totalApplicationsCount };
  }

  var masterEhrmsVals = masterSheet.getRange(2, masterCols.ehrms + 1, masterLastRow - 1, 1).getDisplayValues();
  var output = [];
  for (var r = 0; r < masterEhrmsVals.length; r++) {
    var mCode = String(masterEhrmsVals[r][0] || "").trim();
    output.push([mCode ? (counts[mCode] || 0) : ""]);
  }

  var targetRange = masterSheet.getRange(2, masterCols.totalApplications + 1, output.length, 1);
  targetRange.setNumberFormat("0");
  targetRange.setValues(output);
  return { updatedRows: output.length, totalApplicationsCount: totalApplicationsCount };
}

function matchesReportFilter(appCount, filter) {
  if (filter === "lt1") return appCount < 1;
  if (filter === "gt1_lt6") return appCount > 1 && appCount < 6;
  if (filter === "gt5_lt10") return appCount > 5 && appCount < 10;
  return false;
}

function getReportFilterLabel(filter) {
  if (filter === "lt1") return "आवेदन संख्या < 1 (0 applications)";
  if (filter === "gt1_lt6") return "आवेदन संख्या > 1 और < 6 (2–5 applications)";
  if (filter === "gt5_lt10") return "आवेदन संख्या > 5 और < 10 (6–9 applications)";
  return filter;
}

function getMasterReportData(masterSheet, dataSheet, filter) {
  var dataCols = ensureDataHeaders(dataSheet);
  var masterCols = getMasterColumns(masterSheet);
  if (masterCols.ehrms === -1) {
    throw new Error("Could not find '" + HEADERS.EHRMS + "' column in Master sheet.");
  }

  var counts = {};
  var totalApplicationsInSheet = 0;
  var dataLastRow = dataSheet.getLastRow();
  if (dataLastRow >= 2 && dataCols.ehrms !== -1) {
    var dataEhrmsVals = dataSheet.getRange(2, dataCols.ehrms + 1, dataLastRow - 1, 1).getDisplayValues();
    for (var i = 0; i < dataEhrmsVals.length; i++) {
      var code = String(dataEhrmsVals[i][0] || "").trim();
      if (code) {
        counts[code] = (counts[code] || 0) + 1;
        totalApplicationsInSheet++;
      }
    }
  }

  var masterLastRow = masterSheet.getLastRow();
  var rows = [];
  var totalMasterCount = 0;

  if (masterLastRow >= 2) {
    var masterValues = masterSheet.getRange(2, 1, masterLastRow - 1, masterSheet.getLastColumn()).getDisplayValues();
    for (var r = 0; r < masterValues.length; r++) {
      var row = masterValues[r];
      var ehrms = String(row[masterCols.ehrms] || "").trim();
      if (!ehrms) continue;

      totalMasterCount++;
      var appCount = counts[ehrms] || 0;
      if (matchesReportFilter(appCount, filter)) {
        rows.push({
          ehrmsCode: ehrms,
          employeeName: masterCols.employeeName !== -1 ? String(row[masterCols.employeeName] || "").trim() : "",
          designation: masterCols.designation !== -1 ? String(row[masterCols.designation] || "").trim() : "",
          workPlace: masterCols.workPlace !== -1 ? String(row[masterCols.workPlace] || "").trim() : "",
          nyayPanchayat: masterCols.nyayPanchayat !== -1 ? String(row[masterCols.nyayPanchayat] || "").trim() : "",
          mobile: masterCols.mobile !== -1 ? String(row[masterCols.mobile] || "").trim() : "",
          totalApplications: appCount
        });
      }
    }
  }

  // Sort by lowest application count first, then by Employee Name
  rows.sort(function (a, b) {
    if (a.totalApplications !== b.totalApplications) {
      return a.totalApplications - b.totalApplications;
    }
    return a.employeeName.localeCompare(b.employeeName);
  });

  return {
    rows: rows,
    totalMasterCount: totalMasterCount,
    filteredCount: rows.length,
    totalApplicationsInSheet: totalApplicationsInSheet,
    filter: filter,
    filterLabel: getReportFilterLabel(filter),
    generatedAt: Utilities.formatDate(new Date(), TIMEZONE, "dd/MM/yyyy hh:mm:ss a")
  };
}

function getNextApplicationNo(dataSheet, dataCols) {
  var lastRow = dataSheet.getLastRow();
  var maxNum = 0;

  if (lastRow >= 2 && dataCols.applicationNo !== -1) {
    var appValues = dataSheet.getRange(2, dataCols.applicationNo + 1, lastRow - 1, 1).getDisplayValues();
    var regex = /^CMKAMAL(\d{13})$/;
    for (var i = 0; i < appValues.length; i++) {
      var val = String(appValues[i][0] || "").trim().toUpperCase();
      var match = regex.exec(val);
      if (match) {
        var num = Number(match[1]);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
  }

  var nextNumStr = String(maxNum + 1);
  while (nextNumStr.length < APPLICATION_DIGITS) {
    nextNumStr = "0" + nextNumStr;
  }
  return APPLICATION_PREFIX + nextNumStr;
}

function getRecordsForEhrms(dataSheet, dataCols, ehrmsCode) {
  var lastRow = dataSheet.getLastRow();
  var records = [];
  if (lastRow < 2 || dataCols.ehrms === -1) return records;

  var values = dataSheet.getRange(2, 1, lastRow - 1, dataSheet.getLastColumn()).getDisplayValues();
  var target = String(ehrmsCode || "").trim();

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var rowEhrms = String(row[dataCols.ehrms] || "").trim();
    if (rowEhrms === target) {
      records.push({
        rowIndex: i + 2,
        ehrmsCode: rowEhrms,
        employeeName: dataCols.employeeName !== -1 ? String(row[dataCols.employeeName] || "").trim() : "",
        designation: dataCols.designation !== -1 ? String(row[dataCols.designation] || "").trim() : "",
        workPlace: dataCols.workPlace !== -1 ? String(row[dataCols.workPlace] || "").trim() : "",
        nyayPanchayat: dataCols.nyayPanchayat !== -1 ? String(row[dataCols.nyayPanchayat] || "").trim() : "",
        mobile: dataCols.mobile !== -1 ? String(row[dataCols.mobile] || "").trim() : "",
        applicantName: dataCols.applicantName !== -1 ? String(row[dataCols.applicantName] || "").trim().toUpperCase() : "",
        applicationNo: dataCols.applicationNo !== -1 ? String(row[dataCols.applicationNo] || "").trim().toUpperCase() : "",
        timestamp: dataCols.timestamp !== -1 ? String(row[dataCols.timestamp] || "").trim() : ""
      });
    }
  }
  return records;
}

function isApplicationNoDuplicate(dataSheet, dataCols, applicationNo, excludeRowIndex) {
  var lastRow = dataSheet.getLastRow();
  if (lastRow < 2 || dataCols.applicationNo === -1) return false;

  var values = dataSheet.getRange(2, dataCols.applicationNo + 1, lastRow - 1, 1).getDisplayValues();
  var target = normalizeApplicationNo(applicationNo);
  if (!target) return false;

  for (var i = 0; i < values.length; i++) {
    var sheetRow = i + 2;
    if (excludeRowIndex && sheetRow === excludeRowIndex) continue;
    var val = normalizeApplicationNo(values[i][0]);
    if (val === target) return true;
  }
  return false;
}

function validateEditableFields(applicantName, applicationNo) {
  var cleanApplicant = String(applicantName || "").replace(/\s+/g, " ").trim().toUpperCase();
  var cleanAppNo = String(applicationNo || "").trim().toUpperCase();

  if (!cleanApplicant) {
    throw new Error("आवेदिका का नाम is mandatory.");
  }
  if (!/^[A-Z]+(\s[A-Z]+)*$/.test(cleanApplicant)) {
    throw new Error("आवेदिका का नाम must contain only uppercase English alphabets (A-Z).");
  }
  if (!cleanAppNo) {
    throw new Error("आवेदन संख्या is mandatory.");
  }
  if (!/^CMKAMAL\d{13}$/.test(cleanAppNo)) {
    throw new Error("आवेदन संख्या must start with 'CMKAMAL' followed by exactly 13 digits.");
  }

  return {
    applicantName: cleanApplicant,
    applicationNo: cleanAppNo
  };
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || "lookup").trim();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var masterSheet = ss.getSheetByName(MASTER_SHEET_NAME);
    var dataSheet = ss.getSheetByName(DATA_SHEET_NAME);

    if (!masterSheet) {
      return jsonResponse({ success: false, error: "Sheet '" + MASTER_SHEET_NAME + "' not found." });
    }
    if (!dataSheet) {
      return jsonResponse({ success: false, error: "Sheet '" + DATA_SHEET_NAME + "' not found." });
    }

    if (action === "ping") {
      return jsonResponse({
        success: true,
        message: "Connected to Google Sheets (" + ss.getName() + ")"
      });
    }

    var dataCols = ensureDataHeaders(dataSheet);

    if (action === "nextSequence") {
      return jsonResponse({
        success: true,
        nextApplicationNo: getNextApplicationNo(dataSheet, dataCols)
      });
    }

    if (action === "syncTotals") {
      var syncResult = syncAllMasterTotals();
      return jsonResponse({
        success: true,
        message: "Updated total applications for " + syncResult.updatedRows + " Master rows (" + syncResult.totalApplicationsCount + " total applications)."
      });
    }

    var ehrms = String(params.ehrms || "").trim();
    if (!ehrms) {
      return jsonResponse({ success: false, error: "Please enter EHRMS Code." });
    }

    var employee = findMasterEmployee(masterSheet, ehrms);
    if (!employee) {
      return jsonResponse({
        success: false,
        error: "EHRMS Code '" + ehrms + "' was not found in the Master sheet."
      });
    }

    var records = getRecordsForEhrms(dataSheet, dataCols, ehrms);
    var nextApplicationNo = getNextApplicationNo(dataSheet, dataCols);

    return jsonResponse({
      success: true,
      employee: employee,
      records: records,
      nextApplicationNo: nextApplicationNo
    });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(rawBody);
    var action = String(payload.action || "").trim();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var masterSheet = ss.getSheetByName(MASTER_SHEET_NAME);
    var dataSheet = ss.getSheetByName(DATA_SHEET_NAME);

    if (!masterSheet || !dataSheet) {
      return jsonResponse({ success: false, error: "Required sheets ('Master' / 'Data') not found." });
    }

    if (action === "masterReport") {
      var suppliedPassword = String(payload.password || "");
      if (suppliedPassword !== ADMIN_REPORT_PASSWORD) {
        return jsonResponse({
          success: false,
          error: "गलत पासवर्ड (Invalid admin password)."
        });
      }

      var filterKey = String(payload.filter || "").trim();
      if (filterKey !== "lt1" && filterKey !== "gt1_lt6" && filterKey !== "gt5_lt10") {
        return jsonResponse({
          success: false,
          error: "Invalid filter selected. Allowed filters: lt1, gt1_lt6, gt5_lt10."
        });
      }

      var report = getMasterReportData(masterSheet, dataSheet, filterKey);
      return jsonResponse({
        success: true,
        report: report
      });
    }

    var ehrmsCode = String(payload.ehrmsCode || "").trim();

    if (!ehrmsCode) {
      return jsonResponse({ success: false, error: "EHRMS Code is mandatory." });
    }

    var employee = findMasterEmployee(masterSheet, ehrmsCode);
    if (!employee) {
      return jsonResponse({ success: false, error: "EHRMS Code '" + ehrmsCode + "' not found in Master sheet." });
    }

    if (!employee.employeeName || !employee.designation || !employee.workPlace || !employee.nyayPanchayat || !employee.mobile) {
      return jsonResponse({ success: false, error: "Master record for EHRMS Code '" + ehrmsCode + "' has missing mandatory fields." });
    }

    var dataCols = ensureDataHeaders(dataSheet);
    var validated = validateEditableFields(payload.applicantName, payload.applicationNo);

    if (action === "save") {
      if (isApplicationNoDuplicate(dataSheet, dataCols, validated.applicationNo, null)) {
        return jsonResponse({
          success: false,
          error: "आवेदन संख्या '" + validated.applicationNo + "' पहले से मौजूद है। दो आवेदन संख्या समान नहीं हो सकतीं। (Application number already exists in Data sheet.)"
        });
      }

      var createdTimestamp = Utilities.formatDate(new Date(), TIMEZONE, "dd/MM/yyyy hh:mm:ss a");
      var totalCols = dataSheet.getLastColumn();
      var newRow = new Array(totalCols);
      for (var c = 0; c < totalCols; c++) newRow[c] = "";

      newRow[dataCols.ehrms] = employee.ehrmsCode;
      newRow[dataCols.employeeName] = employee.employeeName;
      newRow[dataCols.designation] = employee.designation;
      newRow[dataCols.workPlace] = employee.workPlace;
      newRow[dataCols.nyayPanchayat] = employee.nyayPanchayat;
      newRow[dataCols.mobile] = employee.mobile;
      newRow[dataCols.applicantName] = validated.applicantName;
      newRow[dataCols.applicationNo] = validated.applicationNo;
      newRow[dataCols.timestamp] = createdTimestamp;

      var targetRowIndex = dataSheet.getLastRow() + 1;
      var range = dataSheet.getRange(targetRowIndex, 1, 1, totalCols);
      range.setNumberFormat("@");
      range.setValues([newRow]);
      SpreadsheetApp.flush();

      var totalApplications = updateMasterTotalForUser(
        masterSheet,
        dataSheet,
        dataCols,
        employee.ehrmsCode,
        employee.rowIndex
      );
      SpreadsheetApp.flush();
      var nextSeqAfterSave = getNextApplicationNo(dataSheet, dataCols);

      return jsonResponse({
        success: true,
        message: "Data saved successfully.",
        record: {
          rowIndex: targetRowIndex,
          ehrmsCode: employee.ehrmsCode,
          employeeName: employee.employeeName,
          designation: employee.designation,
          workPlace: employee.workPlace,
          nyayPanchayat: employee.nyayPanchayat,
          mobile: employee.mobile,
          applicantName: validated.applicantName,
          applicationNo: validated.applicationNo,
          timestamp: createdTimestamp
        },
        totalApplications: totalApplications,
        nextApplicationNo: nextSeqAfterSave
      });
    }

    if (action === "update") {
      var requestedRow = Number(payload.rowIndex || 0);
      var originalAppNo = String(payload.originalApplicationNo || "").trim().toUpperCase();
      var lastRow = dataSheet.getLastRow();
      var totalCols = dataSheet.getLastColumn();
      var resolvedRow = -1;

      // 1. Verify requestedRow first
      if (requestedRow >= 2 && requestedRow <= lastRow) {
        var rowVals = dataSheet.getRange(requestedRow, 1, 1, totalCols).getDisplayValues()[0];
        var rowEhrms = String(rowVals[dataCols.ehrms] || "").trim();
        var rowAppNo = String(rowVals[dataCols.applicationNo] || "").trim().toUpperCase();
        if (rowEhrms === employee.ehrmsCode && (!originalAppNo || rowAppNo === originalAppNo)) {
          resolvedRow = requestedRow;
        }
      }

      // 2. Fallback search by EHRMS + originalApplicationNo in case rows shifted
      if (resolvedRow === -1 && lastRow >= 2) {
        var allRows = dataSheet.getRange(2, 1, lastRow - 1, totalCols).getDisplayValues();
        for (var r = 0; r < allRows.length; r++) {
          var rEhrms = String(allRows[r][dataCols.ehrms] || "").trim();
          var rAppNo = String(allRows[r][dataCols.applicationNo] || "").trim().toUpperCase();
          if (rEhrms === employee.ehrmsCode && rAppNo === originalAppNo) {
            resolvedRow = r + 2;
            break;
          }
        }
      }

      if (resolvedRow === -1) {
        return jsonResponse({
          success: false,
          error: "Could not locate the existing record in Data sheet to update."
        });
      }

      if (isApplicationNoDuplicate(dataSheet, dataCols, validated.applicationNo, resolvedRow)) {
        return jsonResponse({
          success: false,
          error: "आवेदन संख्या '" + validated.applicationNo + "' पहले से किसी अन्य रिकॉर्ड में मौजूद है। दो आवेदन संख्या समान नहीं हो सकतीं। (Application number is already used by another record.)"
        });
      }

      // Read existing timestamp and NEVER modify it on update
      var existingTimestamp = String(
        dataSheet.getRange(resolvedRow, dataCols.timestamp + 1).getDisplayValue() || ""
      ).trim();

      var applicantCell = dataSheet.getRange(resolvedRow, dataCols.applicantName + 1);
      applicantCell.setNumberFormat("@");
      applicantCell.setValue(validated.applicantName);

      var appNoCell = dataSheet.getRange(resolvedRow, dataCols.applicationNo + 1);
      appNoCell.setNumberFormat("@");
      appNoCell.setValue(validated.applicationNo);
      SpreadsheetApp.flush();

      var totalAfterUpdate = updateMasterTotalForUser(
        masterSheet,
        dataSheet,
        dataCols,
        employee.ehrmsCode,
        employee.rowIndex
      );
      SpreadsheetApp.flush();
      var nextSeqAfterUpdate = getNextApplicationNo(dataSheet, dataCols);

      return jsonResponse({
        success: true,
        message: "Data updated successfully.",
        record: {
          rowIndex: resolvedRow,
          ehrmsCode: employee.ehrmsCode,
          employeeName: employee.employeeName,
          designation: employee.designation,
          workPlace: employee.workPlace,
          nyayPanchayat: employee.nyayPanchayat,
          mobile: employee.mobile,
          applicantName: validated.applicantName,
          applicationNo: validated.applicationNo,
          timestamp: existingTimestamp
        },
        totalApplications: totalAfterUpdate,
        nextApplicationNo: nextSeqAfterUpdate
      });
    }

    return jsonResponse({ success: false, error: "Invalid action '" + action + "'." });
  } catch (err) {
    return jsonResponse({
      success: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (eRelease) {}
  }
}
