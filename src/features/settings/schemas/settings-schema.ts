import { z } from 'zod';

export const churchInfoFormSchema = z.object({
  church_name: z
    .string()
    .min(2, { message: '교회 이름은 최소 2글자 이상 입력해 주세요.' })
    .max(50, { message: '교회 이름은 최대 50글자 이하로 입력해 주세요.' }),
  business_number: z
    .string()
    .min(10, { message: '고유번호증 번호는 최소 10자리 이상이어야 합니다.' })
    .regex(/^\d{3}-\d{2}-\d{5}$/, { message: '올바른 고유번호 형식이어야 합니다. (예: 123-45-67890)' }),
  representative_name: z
    .string()
    .min(2, { message: '대표자명(담임목사)은 최소 2글자 이상 입력해 주세요.' })
    .max(30, { message: '대표자명은 최대 30글자 이하로 입력해 주세요.' }),
  address: z
    .string()
    .min(5, { message: '주소는 최소 5글자 이상 입력해 주세요.' })
    .max(200, { message: '주소는 200자 이하로 기입해 주세요.' }),
  phone: z
    .string()
    .min(9, { message: '대표 전화번호는 최소 9자리 이상이어야 합니다.' })
    .max(20, { message: '올바른 전화번호 형식이어야 합니다.' }),
  seal_image_url: z.string().nullable().optional(),
});

export type ChurchInfoFormValues = z.infer<typeof churchInfoFormSchema>;

export interface ChurchInfo {
  id: number;
  church_name: string;
  business_number: string;
  representative_name: string;
  address: string;
  phone: string;
  seal_image_url: string | null;
  created_at: string;
  updated_at: string;
}

export const RoleEnum = z.enum(['super_admin', 'finance_admin', 'crm_admin', 'staff']);
export type SystemRole = z.infer<typeof RoleEnum>;

export const systemUserFormSchema = z.object({
  name: z
    .string()
    .min(2, { message: '사용자 이름은 최소 2글자 이상 입력해 주세요.' })
    .max(20, { message: '이름은 최대 20글자 이하로 입력해 주세요.' }),
  email: z
    .string()
    .email({ message: '올바른 이메일 주소 형식이어야 합니다.' }),
  role: RoleEnum,
  department: z
    .string()
    .min(2, { message: '부서명은 최소 2글자 이상 입력해 주세요.' })
    .max(30, { message: '부서명은 최대 30글자 이하로 입력해 주세요.' }),
});

export type SystemUserFormValues = z.infer<typeof systemUserFormSchema>;

export interface SystemUser {
  id: string;
  name: string;
  email: string;
  role: SystemRole;
  department: string;
  created_at: string;
  updated_at: string;
}
