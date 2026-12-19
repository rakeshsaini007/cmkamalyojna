export interface EmployeeMaster {
  ehrmsCode: string;
  employeeName: string;
  designation: string;
  workPlace: string;
  nyayPanchayat: string;
  mobile: string;
}

export interface DataRecord extends EmployeeMaster {
  rowIndex: number;
  applicantName: string;
  applicationNo: string;
  timestamp: string;
}

export interface ApplicationCardState {
  localId: string;
  isSaved: boolean;
  rowIndex?: number;
  originalApplicationNo?: string;
  ehrmsCode: string;
  employeeName: string;
  designation: string;
  workPlace: string;
  nyayPanchayat: string;
  mobile: string;
  applicantName: string;
  applicationNo: string;
  timestamp: string;
  isSubmitting: boolean;
  dirty: boolean;
}

export interface LookupResponse {
  success: boolean;
  error?: string;
  employee?: EmployeeMaster;
  records?: DataRecord[];
  nextApplicationNo?: string;
}

export interface SaveUpdateResponse {
  success: boolean;
  message?: string;
  error?: string;
  record?: DataRecord;
  nextApplicationNo?: string;
}

export interface AlertModalState {
  open: boolean;
  type: 'save' | 'update' | 'error';
  title: string;
  message: string;
  applicationNo?: string;
  applicantName?: string;
  timestamp?: string;
}

export type MasterReportFilter = 'lt1' | 'gt1_lt6' | 'gt5_lt10';

export interface MasterReportRow extends EmployeeMaster {
  totalApplications: number;
}

export interface MasterReportData {
  rows: MasterReportRow[];
  totalMasterCount: number;
  filteredCount: number;
  totalApplicationsInSheet: number;
  filter: MasterReportFilter;
  filterLabel: string;
  generatedAt: string;
}

export interface MasterReportResponse {
  success: boolean;
  error?: string;
  report?: MasterReportData;
}
