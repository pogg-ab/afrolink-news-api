export interface BaseResponse<T = any> {
  Success: boolean;
  Message: string;
  Object: T | null;
  Errors: string[] | null;
}

export interface PaginatedResponse<T = any> {
  Success: boolean;
  Message: string;
  Object: T[];
  PageNumber: number;
  PageSize: number;
  TotalSize: number;
  Errors: string[] | null;
}

export function createBaseResponse<T = any>(
  success: boolean,
  message: string,
  data: T | null = null,
  errors: string[] | null = null
): BaseResponse<T> {
  return {
    Success: success,
    Message: message,
    Object: data,
    Errors: errors,
  };
}

export function createPaginatedResponse<T = any>(
  success: boolean,
  message: string,
  data: T[],
  pageNumber: number,
  pageSize: number,
  totalSize: number,
  errors: string[] | null = null
): PaginatedResponse<T> {
  return {
    Success: success,
    Message: message,
    Object: data,
    PageNumber: pageNumber,
    PageSize: pageSize,
    TotalSize: totalSize,
    Errors: errors,
  };
}
