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
