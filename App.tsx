import "react-native-url-polyfill/auto";
import React, { useEffect, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  KeyboardAvoidingView, Platform, Pressable, SafeAreaView, Modal,
  ScrollView, StatusBar, StyleSheet, Text, TextInput, View, ActivityIndicator
} from "react-native";
import { createClient } from "@supabase/supabase-js";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";

const SUPABASE_URL = "https://gzjkikvvdtjpoxrrwvmi.supabase.co";
// Supabase public client key only.
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd6amtpa3Z2ZHRqcG94cnJ3dm1pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5Njg5MTksImV4cCI6MjEwOTU0NDkxOX0.uS6_ozaKf9QLDU63kg999dipR0jBejibnQHcm55MzSs";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
});

const C = { primary:"#C51F2A", dark:"#A71922", orange:"#E56B45", bg:"#F5F5F5", text:"#202124", muted:"#777D84", border:"#E1E1E1", success:"#43A66A", pale:"#FCEEEF" };
const DEPARTMENTS = ["الموارد البشرية","التخطيط والمخازن","الجودة والبحث والتطوير","الصيانة","المبيعات والتسويق","الرقابة والمراجعة الداخلية","الصفيح","المالية","إنتاج الطلاء","إنتاج الجاما"];
const GRADES = ["الأولى","الثانية","الثالثة","الرابعة","الخامسة","السادسة","السابعة","الثامنة","التاسعة"];
const QUALIFICATIONS = ["تعليم أساسي","ثانوية عامة","دبلوم","جامعي"];
const SCALE_1: [number,string][] = [[5,"راضي تماماً"],[4,"راضي"],[3,"محايد"],[2,"غير راضي"],[1,"غير راضي إطلاقاً"]];
const SCALE_2: [number,string][] = [[5,"ممتاز"],[4,"جيد جداً"],[3,"جيد"],[2,"مقبول"],[1,"ضعيف"]];
const SCALE_LOYALTY: [number,string][] = [[5,"أوافق بشدة"],[4,"أوافق"],[3,"محايد"],[2,"لا أوافق"],[1,"لا أوافق بشدة"]];

type Question = { question_no:number; domain_no:number; domain_name:string; question_text:string; is_morale_question?:boolean };
type Period = { survey_id:number; start_at:string|null; end_at:string|null; is_enabled:boolean };
type Survey = { id:number; survey_code:string; survey_name:string; description?:string; is_active:boolean; period:Period|null; questions:Question[] };
type Employee = { id:string; employee_number:string; employee_name:string; is_survey_admin:boolean; department_id?:string|null };
type ResponseRow = { id:number; survey_id:number; employee_number:string; employee_name:string|null; department:string; job_grade:string; service_years:number; qualification:string; morale_reason:string|null; domain1_average:number|null; domain2_average:number|null; domain3_average:number|null; overall_average:number|null; submitted_at:string; answers?:any[] };
type WorkflowData = { branches:any[]; employees:any[]; managers:any[]; branch_approvers:any[] };

const avg = (a:number[]) => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
const dateOpen = (p:Period|null) => !!p && p.is_enabled && (!p.start_at || new Date(p.start_at).getTime() <= Date.now()) && (!p.end_at || new Date(p.end_at).getTime() >= Date.now());
const formatDateOnly = (v:any) => {
  if(!v) return "—";
  const d = new Date(v);
  if(Number.isNaN(d.getTime())) return String(v);
  return `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
};
const formatDateRange = (p:Period|null) => {
  if(!p) return "الفترة غير محددة";
  const a = formatDateOnly(p.start_at), b = formatDateOnly(p.end_at);
  if(a==="—" && b==="—") return "الفترة غير محددة";
  if(a!=="—" && b==="—") return `من ${a}`;
  if(a==="—" && b!=="—") return `إلى ${b}`;
  return `${a} إلى ${b}`;
};
const dateInputToIso = (value:string, endOfDay=false) => {
  const raw=String(value||"").trim();
  if(!raw) return null;
  let year=0,month=0,day=0,time="";
  const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  const local=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if(iso){year=Number(iso[1]);month=Number(iso[2]);day=Number(iso[3]);if(iso[4]!==undefined)time=`${String(Math.min(23,Number(iso[4]))).padStart(2,"0")}:${String(Math.min(59,Number(iso[5]))).padStart(2,"0")}:${String(Math.min(59,Number(iso[6]||0))).padStart(2,"0")}`;}
  else if(local){day=Number(local[1]);month=Number(local[2]);year=Number(local[3]);if(local[4]!==undefined)time=`${String(Math.min(23,Number(local[4]))).padStart(2,"0")}:${String(Math.min(59,Number(local[5]))).padStart(2,"0")}:00`;}
  else return null;
  const check=new Date(year,month-1,day);
  if(year<1900||month<1||month>12||day<1||check.getFullYear()!==year||check.getMonth()!==month-1||check.getDate()!==day) return null;
  return `${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}T${time||(endOfDay?"23:59:59":"00:00:00")}+03:00`;
};
const parseDateValue = (value:any) => {
  if(!value) return 0;
  const raw=String(value).trim();
  const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(iso){const d=new Date(Number(iso[1]),Number(iso[2])-1,Number(iso[3]));return Number.isNaN(d.getTime())?0:d.getTime();}
  const local=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if(local){const d=new Date(Number(local[3]),Number(local[2])-1,Number(local[1]));return Number.isNaN(d.getTime())?0:d.getTime();}
  const d=new Date(raw);return Number.isNaN(d.getTime())?0:d.getTime();
};
const errText = (e:any) => e?.message || e?.details || "حدث خطأ غير متوقع.";
const escapeCsv = (v:any) => `"${String(v ?? "").replace(/"/g,'""')}"`;
const pick = (row:any, keys:string[], fallback:any="") => { for(const k of keys){ if(row?.[k]!==undefined && row?.[k]!==null) return row[k]; } return fallback; };
const asArray = (v:any) => Array.isArray(v)?v:[];
const normalizeWorkflowData = (raw:any):WorkflowData => {
  let d=raw;
  if(Array.isArray(d) && d.length===1 && d[0] && typeof d[0]==="object") d=d[0];
  if(d?.data && typeof d.data==="object") d=d.data;
  return {
    branches:asArray(pick(d,["branches","workflow_branches","branch_list"])),
    employees:asArray(pick(d,["employees","employee_list","staff"])),
    managers:asArray(pick(d,["managers","manager_list","direct_managers"])),
    branch_approvers:asArray(pick(d,["branch_approvers","approvers","branchApprovers"]))
  };
};
const employeeNoOf = (r:any) => String(pick(r,["employee_number","manager_employee_number","approver_employee_number","assigned_employee_number","user_employee_number","number","employeeNo"]));
const employeeNameOf = (r:any) => String(pick(r,["employee_name","manager_employee_name","approver_employee_name","assigned_employee_name","user_employee_name","display_name","name"],"موظف"));
const branchCodeOf = (r:any) => String(pick(r,["branch_code","code"]));
const branchNameOf = (r:any) => String(pick(r,["branch_name","name","branch"]));

export default function App() {
  const [screen,setScreen] = useState<"login"|"dashboard"|"home"|"employee"|"survey"|"result"|"admin"|"workflow"|"employees"|"module"|"surveyHub"|"settings"|"notifications"|"employeeRequests"|"employeeRequestsHub"|"assetRequest"|"performanceHub"|"performanceTask"|"performanceResults"|"performanceFormsAdmin"|"performanceCyclesAdmin"|"performanceReportsAdmin"|"orgStructure">("login");
  const [employeeNo,setEmployeeNo] = useState("");
  const [password,setPassword] = useState("");
  const [employee,setEmployee] = useState<Employee|null>(null);
  const [roleCodes,setRoleCodes] = useState<string[]>([]);
  const [permissions,setPermissions] = useState<Record<string,boolean>>({});
  const [systemAdmin,setSystemAdmin] = useState(false);
  const [orgStructureAdmin,setOrgStructureAdmin] = useState(false);
  const [orgUnits,setOrgUnits] = useState<any[]>([]);
  const [orgEmployees,setOrgEmployees] = useState<any[]>([]);
  const [orgPositions,setOrgPositions] = useState<any[]>([]);
  const [orgDirectManagers,setOrgDirectManagers] = useState<any[]>([]);
  const [orgSelectedUnitCode,setOrgSelectedUnitCode] = useState("");
  const [orgPositionSearch,setOrgPositionSearch] = useState("");
  const [orgSelectedPositionEmployee,setOrgSelectedPositionEmployee] = useState<any>(null);
  const [orgDepartmentSearch,setOrgDepartmentSearch] = useState("");
  const [orgSelectedDepartmentEmployee,setOrgSelectedDepartmentEmployee] = useState<any>(null);
  const [catalog,setCatalog] = useState<Survey[]>([]);
  const [surveyParticipation,setSurveyParticipation] = useState<Record<number,boolean>>({});
  const [selectedSurvey,setSelectedSurvey] = useState<Survey|null>(null);
  const [department,setDepartment] = useState("");
  const [grade,setGrade] = useState("");
  const [years,setYears] = useState("");
  const [qualification,setQualification] = useState("");
  const [answers,setAnswers] = useState<Record<number,number>>({});
  const [reason,setReason] = useState("");
  const [busy,setBusy] = useState(false);
  const [actionDialog,setActionDialog] = useState<any>(null);
  const showAppAlert = (title:string, message?:any, buttons?:any[]) => {
    const titleText=String(title||"");
    const tone=titleText.includes("تعذر")||titleText.includes("فشل")?"error":titleText.includes("تم")||titleText.includes("نجاح")?"success":titleText.includes("تأكيد")?"confirm":"info";
    const normalizedButtons=Array.isArray(buttons)&&buttons.length?buttons:[{text:"موافق",style:"default"}];
    setActionDialog({kind:"alert",tone,title:titleText,message:String(message??""),buttons:normalizedButtons});
  };
  const [result,setResult] = useState<any>(null);
  const [adminSurveyId,setAdminSurveyId] = useState(1);
  const [adminRows,setAdminRows] = useState<ResponseRow[]>([]);
  const [selectedResponse,setSelectedResponse] = useState<number|null>(null);
  const [periodStart,setPeriodStart] = useState("");
  const [periodEnd,setPeriodEnd] = useState("");
  const [periodEnabled,setPeriodEnabled] = useState(false);
  const [workflowData,setWorkflowData] = useState<WorkflowData>({branches:[],employees:[],managers:[],branch_approvers:[]});
  const [workflowSearch,setWorkflowSearch] = useState("");
  const [workflowSelectedEmployee,setWorkflowSelectedEmployee] = useState<any>(null);
  const [workflowEmployeePickerOpen,setWorkflowEmployeePickerOpen] = useState(false);
  const [workflowBulkManager,setWorkflowBulkManager] = useState("");
  const [workflowBulkManagerSearch,setWorkflowBulkManagerSearch] = useState("");
  const [workflowBulkManagerPickerOpen,setWorkflowBulkManagerPickerOpen] = useState(false);
  const [workflowBulkEmployeeSearch,setWorkflowBulkEmployeeSearch] = useState("");
  const [workflowBulkSelectedEmployees,setWorkflowBulkSelectedEmployees] = useState<string[]>([]);
  const [workflowBranch,setWorkflowBranch] = useState("NAQIL");
  const [workflowManager,setWorkflowManager] = useState("");
  const [workflowApproverRole,setWorkflowApproverRole] = useState<"SERVICES_ADMIN"|"REQUEST_AUDITOR">("SERVICES_ADMIN");
  const [workflowApproverEmployee,setWorkflowApproverEmployee] = useState("");
  const [employeesRows,setEmployeesRows] = useState<any[]>([]);
  const [employeeSearch,setEmployeeSearch] = useState("");
  const [selectedEmployeeRecord,setSelectedEmployeeRecord] = useState<any>(null);
  const [editEmployeeJobTitle,setEditEmployeeJobTitle] = useState("");
  const [editEmployeeActive,setEditEmployeeActive] = useState(true);
  const [activeModule,setActiveModule] = useState<"assets"|"grievances"|"suggestions"|"services"|"reports">("assets");
  const [moduleTab,setModuleTab] = useState<"mine"|"manage">("mine");
  const [surveyTab,setSurveyTab] = useState<"mine"|"manage">("mine");
  const [pendingCounts,setPendingCounts] = useState<Record<string,number>>({surveys:0,grievances:0,suggestions:0,services:0,assets:0});
  const [employeeRequests,setEmployeeRequests] = useState<any>({manager:[],services:[],review:[],is_manager:false,is_services:false,is_review:false});
  const [requestHubRows,setRequestHubRows] = useState<any[]>([]);
  const [requestHubTab,setRequestHubTab] = useState("ALL");
  const [requestHubStatus,setRequestHubStatus] = useState("ALL");
  const [requestHubSearch,setRequestHubSearch] = useState("");
  const [requestHubFilterOpen,setRequestHubFilterOpen] = useState(false);
  const [requestHubFrom,setRequestHubFrom] = useState("");
  const [requestHubTo,setRequestHubTo] = useState("");
  const [requestHubSort,setRequestHubSort] = useState("NEWEST");
  const [requestHubDepartment,setRequestHubDepartment] = useState("ALL");
  const [requestHubDestination,setRequestHubDestination] = useState("ALL");
  const [requestHubServiceType,setRequestHubServiceType] = useState("ALL");
  const [performanceTasks,setPerformanceTasks] = useState<any[]>([]);
  const [selectedPerformanceTaskRole,setSelectedPerformanceTaskRole] = useState<"SUBORDINATE"|"MANAGER"|"PEER"|"SELF">("SUBORDINATE");
  const [performanceResults,setPerformanceResults] = useState<any[]>([]);
  const [selectedPerformanceTask,setSelectedPerformanceTask] = useState<any>(null);
  const [performanceAnswers,setPerformanceAnswers] = useState<Record<string,number>>({});
  const [performanceType,setPerformanceType] = useState<"ANNUAL"|"IDEAL_EMPLOYEE"|"UNKNOWN_SOLDIER"|"WORKERS_NEW_EMPLOYEE">("ANNUAL");
  const [performanceCycleName,setPerformanceCycleName] = useState("");
  const [performanceStartDate,setPerformanceStartDate] = useState("");
  const [performanceEndDate,setPerformanceEndDate] = useState("");
  const [performanceCycleStatus,setPerformanceCycleStatus] = useState<any>(null);
  const [performanceResultDetails,setPerformanceResultDetails] = useState<any[]>([]);
  const [selectedPerformanceResultRole,setSelectedPerformanceResultRole] = useState<"MANAGER"|"SUBORDINATE"|"PEER"|"SELF">("MANAGER");
  const [adminResultRole,setAdminResultRole] = useState<"SUBORDINATE"|"MANAGER"|"PEER"|"SELF">("SUBORDINATE");
  const [performanceCycles,setPerformanceCycles] = useState<any[]>([]);
  const [selectedAdminCycleId,setSelectedAdminCycleId] = useState("");
  const [cycleEditStart,setCycleEditStart] = useState("");
  const [cycleEditEnd,setCycleEditEnd] = useState("");
  const [adminCycleSummary,setAdminCycleSummary] = useState<any>(null);
  const [adminCycleUnits,setAdminCycleUnits] = useState<any[]>([]);
  const [adminCycleEmployees,setAdminCycleEmployees] = useState<any[]>([]);
  const [adminCycleEvaluators,setAdminCycleEvaluators] = useState<any[]>([]);
  const [adminReportTab,setAdminReportTab] = useState<"SUMMARY"|"UNITS"|"EMPLOYEES"|"EVALUATORS">("SUMMARY");
  const [formAdminUnits,setFormAdminUnits] = useState<any[]>([]);
  const [formAdminEmployees,setFormAdminEmployees] = useState<any[]>([]);
  const [formAdminIndividual,setFormAdminIndividual] = useState<any[]>([]);
  const [formAdminRules,setFormAdminRules] = useState<any[]>([]);
  const [formAdminBatches,setFormAdminBatches] = useState<any[]>([]);
  const [formAdminHistory,setFormAdminHistory] = useState<any[]>([]);
  const [formAdminScope,setFormAdminScope] = useState<"INDIVIDUAL"|"GROUP"|"DEPARTMENT"|"ADMINISTRATION">("INDIVIDUAL");
  const [formAdminFormType,setFormAdminFormType] = useState("ADMINISTRATIVE");
  const [formAdminEmployeeSearch,setFormAdminEmployeeSearch] = useState("");
  const [formAdminSelectedEmployee,setFormAdminSelectedEmployee] = useState<any>(null);
  const [formAdminGroupSearch,setFormAdminGroupSearch] = useState("");
  const [formAdminSelectedEmployees,setFormAdminSelectedEmployees] = useState<string[]>([]);
  const [formAdminBatchName,setFormAdminBatchName] = useState("");
  const [formAdminSelectedBatch,setFormAdminSelectedBatch] = useState<any>(null);
  const [formAdminSelectedUnit,setFormAdminSelectedUnit] = useState<any>(null);
  const [formAdminTab,setFormAdminTab] = useState<"ASSIGN"|"CURRENT"|"HISTORY">("ASSIGN");

  const [moduleRows,setModuleRows] = useState<any[]>([]);
  const [moduleLookups,setModuleLookups] = useState<any[]>([]);
  const [moduleSearch,setModuleSearch] = useState("");
  const [moduleStatusFilter,setModuleStatusFilter] = useState<"ALL"|"REVIEW"|"APPROVED"|"REJECTED">("ALL");
  const [moduleFrom,setModuleFrom] = useState("");
  const [moduleTo,setModuleTo] = useState("");
  const [moduleDestination,setModuleDestination] = useState("ALL");
  const [moduleDepartment,setModuleDepartment] = useState("ALL");
  const [moduleServiceType,setModuleServiceType] = useState("ALL");
  const [moduleSort,setModuleSort] = useState("NEWEST");
  const [moduleShowForm,setModuleShowForm] = useState(false);
  const [grievanceEntryChoice,setGrievanceEntryChoice] = useState<"GRIEVANCE"|"APPEAL"|null>(null);
  const [moduleSelected,setModuleSelected] = useState<any>(null);
  const [moduleTitle,setModuleTitle] = useState("");
  const [moduleDescription,setModuleDescription] = useState("");
  const [moduleType,setModuleType] = useState("");
  const [moduleCategory,setModuleCategory] = useState("");
  const [moduleExtra,setModuleExtra] = useState("");
  const [reportRows,setReportRows] = useState<Record<string,any[]>>({});
  const [moduleAction,setModuleAction] = useState("");
  const [moduleEmployeeNo,setModuleEmployeeNo] = useState("");
  const [moduleCondition,setModuleCondition] = useState("good");
  const [moduleNotes,setModuleNotes] = useState("");
  const [moduleCost,setModuleCost] = useState("");
  const [moduleRelatedRows,setModuleRelatedRows] = useState<any[]>([]);
  const [moduleAnonymous,setModuleAnonymous] = useState(false);
  const [grievanceAttachment,setGrievanceAttachment] = useState<any>(null);
  const [assetRequestName,setAssetRequestName] = useState("");
  const [assetRequestReason,setAssetRequestReason] = useState("");
  const [assetRequestSpecs,setAssetRequestSpecs] = useState("");
  const [moduleBranch,setModuleBranch] = useState("ADMINISTRATION");
  const [moduleRequiredDate,setModuleRequiredDate] = useState("");
  const [moduleActionRequested,setModuleActionRequested] = useState("");
  const [investigationFindings,setInvestigationFindings] = useState("");
  const [investigationRecommendations,setInvestigationRecommendations] = useState("");
  const [investigationConclusion,setInvestigationConclusion] = useState("");

  const questions = selectedSurvey?.questions || [];
  const progress = useMemo(()=>questions.length ? Math.round(Object.keys(answers).length/questions.length*100) : 0,[answers,questions.length]);
  const activeAdminSurvey = catalog.find(x=>x.id===adminSurveyId);
  const adminStats = useMemo(()=>({
    count:adminRows.length,
    overall:avg(adminRows.map(x=>Number(x.overall_average)||0)),
    d1:avg(adminRows.map(x=>Number(x.domain1_average)||0)),
    d2:avg(adminRows.map(x=>Number(x.domain2_average)||0)),
    d3:avg(adminRows.map(x=>Number(x.domain3_average)||0))
  }),[adminRows]);

  const loadSurveyParticipation = async (list:Survey[], employeeNumber?:string) => {
    if(!employeeNumber) return;
    const active=list.filter(x=>x.is_active);
    const checks=await Promise.all(active.map(async sv=>{
      try{
        const {data,error}=await supabase.rpc("check_survey_submission",{p_employee_number:employeeNumber,p_survey_id:sv.id});
        if(error) throw error;
        return [sv.id,data===true] as [number,boolean];
      }catch(_e){ return [sv.id,false] as [number,boolean]; }
    }));
    setSurveyParticipation(Object.fromEntries(checks));
  };

  const surveyDaysLeft = (p:Period|null) => {
    if(!p?.end_at) return null;
    const end=new Date(p.end_at).getTime();
    if(Number.isNaN(end)) return null;
    return Math.max(0,Math.ceil((end-Date.now())/86400000));
  };

  const loadCatalog = async () => {
    const {data,error} = await supabase.rpc("get_survey_catalog");
    if(error) throw error;
    const list = (Array.isArray(data) ? data : data?.surveys || []) as Survey[];
    setCatalog(list);
    return list;
  };

  const loadAuthenticatedContext = async (authUser:any) => {
    const {data:profile,error:profileError} = await supabase
      .from("user_profiles")
      .select("user_id,employee_id,display_name,is_active")
      .eq("user_id",authUser.id)
      .maybeSingle();
    const email = String(authUser.email || "").trim().toLowerCase();
    const emailMatch = email.match(/^emp-(.+)@hr\.company\.invalid$/);
    const loginEmployeeNumber = emailMatch?.[1]?.trim() || "";

    if(profileError && !loginEmployeeNumber) throw profileError;

    let empRow:any = null;

    if(profile?.employee_id){
      const {data,error} = await supabase
        .from("employees")
        .select("id,employee_number,employee_name,is_active,employment_status")
        .eq("id",profile.employee_id)
        .maybeSingle();
      if(error) throw error;
      empRow = data;
    }

    if(!empRow && loginEmployeeNumber){
      const {data,error} = await supabase
        .from("employees")
        .select("id,employee_number,employee_name,is_active,employment_status")
        .eq("employee_number",loginEmployeeNumber)
        .maybeSingle();
      if(error) throw error;
      empRow = data;
    }

    if(!empRow && loginEmployeeNumber){
      const {data,error} = await supabase
        .from("employees")
        .select("id,employee_number,employee_name,is_active,employment_status")
        .eq("employee_number",loginEmployeeNumber)
        .eq("is_active",true)
        .maybeSingle();
      if(error) throw error;
      empRow = data;
    }

    if(!empRow)
      throw new Error("لم يتم العثور على سجل الموظف المرتبط بالحساب. تحقق من وجود الرقم الوظيفي وتفعيل الموظف.");

    if(loginEmployeeNumber && String(empRow.employee_number) !== loginEmployeeNumber)
      throw new Error("رقم الموظف المرتبط بالحساب لا يطابق رقم الدخول. راجع مسؤول النظام لتصحيح الربط.");

    if(empRow.is_active !== true)
      throw new Error("ملف الموظف غير مفعل في سجل الموظفين. راجع مسؤول النظام لتفعيل is_active.");

    const {data:userRoleRows,error:rolesError} = await supabase
      .from("user_roles").select("role_id").eq("user_id",authUser.id);
    if(rolesError) throw rolesError;
    const roleIds=(userRoleRows||[]).map((x:any)=>x.role_id);
    let codes:string[]=[];
    if(roleIds.length){
      const {data:roleRows,error:roleError}=await supabase
        .from("roles").select("role_code").in("id",roleIds).eq("is_active",true);
      if(roleError) throw roleError;
      codes=(roleRows||[]).map((x:any)=>x.role_code);
    }
    setRoleCodes(codes);

    const permissionCodes=["SURVEYS_VIEW","SURVEYS_MANAGE","ASSETS_VIEW","ASSETS_CREATE","ASSETS_UPDATE","ASSETS_ASSIGN","ASSETS_MAINTAIN","ASSETS_MOVE","ASSETS_DISPOSE","GRIEVANCES_VIEW","GRIEVANCES_CREATE","GRIEVANCES_MANAGE","GRIEVANCES_INVESTIGATE","GRIEVANCES_DECIDE","IDEAS_VIEW","IDEAS_CREATE","IDEAS_REVIEW","IDEAS_IMPLEMENT","SERVICES_VIEW","SERVICES_CREATE","SERVICES_MANAGE","REPORTS_VIEW","EMPLOYEES_VIEW","EMPLOYEES_UPDATE","USERS_MANAGE","SETTINGS_MANAGE"];
    const permissionResults=await Promise.all(permissionCodes.map(async code=>{
      const {data,error}=await supabase.rpc("has_permission",{p_permission_code:code});
      if(error) return [code,false] as [string,boolean];
      return [code,data===true] as [string,boolean];
    }));
    const permissionMap=Object.fromEntries(permissionResults);
    setPermissions(permissionMap);
    const {data:isAdmin,error:adminCheckError}=await supabase.rpc("is_system_admin");
    const adminFlag =
      isAdmin === true ||
      String(isAdmin ?? "").toLowerCase() === "true" ||
      isAdmin?.is_system_admin === true ||
      isAdmin?.is_system_admin === "true" ||
      (Array.isArray(isAdmin) && isAdmin.some((r:any)=>r?.is_system_admin === true || r?.is_system_admin === "true"));
    let finalRoleCodes = codes;
    if (!finalRoleCodes.length) {
      const {data:joinedRoles} = await supabase
        .from("user_roles")
        .select("role:roles(role_code,is_active)")
        .eq("user_id",authUser.id);
      finalRoleCodes = (joinedRoles||[])
        .map((r:any)=>Array.isArray(r.role)?r.role[0]?.role_code:r.role?.role_code)
        .filter(Boolean);
      if (finalRoleCodes.length) setRoleCodes(finalRoleCodes);
    }
    const isSystemAdministrator = adminFlag || finalRoleCodes.includes("SYSTEM_ADMIN");
    setSystemAdmin(isSystemAdministrator);
    let orgAdminFlag=false;
    try{
      const {data:orgAdminData,error:orgAdminError}=await supabase.rpc("is_org_structure_admin");
      if(orgAdminError) throw orgAdminError;
      orgAdminFlag=orgAdminData===true || String(orgAdminData??"").toLowerCase()==="true" || orgAdminData?.is_org_structure_admin===true;
    }catch(orgAdminError:any){
      console.warn("is_org_structure_admin check:",errText(orgAdminError));
      orgAdminFlag=false;
    }
    setOrgStructureAdmin(orgAdminFlag);
    if (adminCheckError) console.warn("is_system_admin check:", adminCheckError.message);

    let surveyAdmin=false;
    try{
      const {data:surveyEmployee}=await supabase.rpc("get_survey_employee",{p_employee_number:empRow.employee_number});
      const surveyRow=Array.isArray(surveyEmployee)?surveyEmployee[0]:surveyEmployee;
      surveyAdmin=!!surveyRow?.is_survey_admin;
    }catch(_e){ surveyAdmin=false; }

    const emp:Employee={
      id:String(empRow.id),
      employee_number:empRow.employee_number,
      employee_name:profile?.display_name||empRow.employee_name,
      is_survey_admin:surveyAdmin || permissionMap.SURVEYS_MANAGE===true || isSystemAdministrator,
      department_id:empRow.department_id||null
    };
    setEmployee(emp);
    setEmployeeNo(emp.employee_number);
    setScreen("dashboard");
  };

  const login = async () => {
    const no=employeeNo.trim();
    if(!no || !password){showAppAlert("بيانات الدخول","أدخل الرقم الوظيفي وكلمة المرور.");return;}
    if(!/^[0-9A-Za-z-]{3,30}$/.test(no)){showAppAlert("الرقم الوظيفي غير صحيح","تحقق من الرقم الوظيفي.");return;}
    const email=`emp-${no}@hr.company.invalid`;
    setBusy(true);
    try{
      let authResult = await supabase.auth.signInWithPassword({email,password});

      if(authResult.error && password !== no && /invalid login credentials/i.test(authResult.error.message || "")){
        authResult = await supabase.auth.signInWithPassword({email,password:no});
      }

      if(authResult.error) throw authResult.error;
      if(!authResult.data.user) throw new Error("تعذر التحقق من حساب المستخدم.");
      await loadAuthenticatedContext(authResult.data.user);
    }catch(e:any){
      await supabase.auth.signOut();
      const msg = /invalid login credentials/i.test(e?.message || "")
        ? "بيانات الدخول غير صحيحة. تحقق من الرقم الوظيفي وكلمة المرور. إذا كان الحساب جديداً، فجرّب الرقم الوظيفي ككلمة المرور الأولية."
        : errText(e);
      showAppAlert("تعذر تسجيل الدخول",msg);
    }finally{setBusy(false);}
  };

  useEffect(()=>{
    let alive=true;
    supabase.auth.getSession().then(async ({data,error})=>{
      if(!alive || error || !data.session?.user) return;
      setBusy(true);
      try{await loadAuthenticatedContext(data.session.user);}
      catch(e:any){await supabase.auth.signOut(); if(alive) showAppAlert("تعذر استعادة الجلسة",errText(e));}
      finally{if(alive) setBusy(false);}
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{
      if(event==="SIGNED_OUT" && alive){setEmployee(null);setRoleCodes([]);setPermissions({});setSystemAdmin(false);setOrgStructureAdmin(false);setOrgUnits([]);setOrgEmployees([]);setOrgPositions([]);setOrgDirectManagers([]);setScreen("login");}
    });
    return ()=>{alive=false;subscription.unsubscribe();};
  },[]);

  const loadAdmin = async (surveyId:number, empNo=employee?.employee_number) => {
    if(!empNo) return;
    setBusy(true);
    try {
      const {data,error} = await supabase.rpc("get_survey_admin_dashboard",{p_employee_number:empNo,p_survey_id:surveyId});
      if(error) throw error;
      const rows = Array.isArray(data) ? data : data?.responses || [];
      setAdminRows(rows as ResponseRow[]);
    } catch(e:any){showAppAlert("تعذر تحميل لوحة المدير",errText(e));}
    finally{setBusy(false);}
  };

  const chooseSurvey = async (survey:Survey) => {
    if(!survey.is_active){showAppAlert("الاستبيان غير متاح","هذا الاستبيان غير مفعل حالياً.");return;}
    if(!dateOpen(survey.period)){showAppAlert("الاستبيان مغلق","لم يتم فتح هذا الاستبيان حالياً أو أن فترة المشاركة انتهت.");return;}
    if(!survey.questions?.length){showAppAlert("لا توجد أسئلة","لم يتم تحميل أسئلة هذا الاستبيان.");return;}
    setSelectedSurvey(survey); setAnswers({}); setReason(""); setDepartment(""); setGrade(""); setYears(""); setQualification(""); setScreen("employee");
  };

  const validateEmployee = () => {
    const y=Number(years);
    if(!department) return "اختر القسم.";
    if(!grade) return "اختر الدرجة الوظيفية.";
    if(!Number.isInteger(y)||y<1||y>30) return "أدخل سنوات خدمة من 1 إلى 30.";
    if(!qualification) return "اختر المؤهل.";
    return null;
  };

  const startSurvey = async () => {
    const v=validateEmployee(); if(v){showAppAlert("بيانات ناقصة",v);return;}
    if(!employee || !selectedSurvey) return;
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc("check_survey_submission",{p_employee_number:employee.employee_number,p_survey_id:selectedSurvey.id});
      if(error) throw error;
      if(data===true){showAppAlert("مشاركة سابقة","سبق لك المشاركة في هذا الاستبيان.");return;}
      setScreen("survey");
    } catch(e:any){showAppAlert("تعذر التحقق",errText(e));}
    finally{setBusy(false);}
  };

  const submit = async () => {
    if(!selectedSurvey || !employee) return;
    if(Object.keys(answers).length!==questions.length){showAppAlert("الاستبيان غير مكتمل",`المتبقي ${questions.length-Object.keys(answers).length} سؤالاً.`);return;}
    setBusy(true);
    try {
      const payload = questions.map(q=>({question_no:q.question_no,domain_no:q.domain_no,answer_value:answers[q.question_no]}));
      let data:any, error:any;
      if(selectedSurvey.id===1){
        const r=await supabase.rpc("submit_survey_1_response",{
          p_employee_number:employee.employee_number,p_department:department,p_job_grade:grade,
          p_service_years:Number(years),p_qualification:qualification,p_morale_reason:reason.trim()||null,p_answers:payload
        }); data=r.data; error=r.error;
      } else if(selectedSurvey.id===2){
        const r=await supabase.rpc("submit_survey_2_response",{
          p_employee_number:employee.employee_number,p_department:department,p_job_grade:grade,
          p_service_years:Number(years),p_qualification:qualification,
          p_answers:questions.map(q=>({question_no:q.question_no,answer_value:answers[q.question_no]}))
        }); data=r.data; error=r.error;
      } else if(selectedSurvey.id===3){
        const r=await supabase.rpc("submit_survey_3_response",{
          p_employee_number:employee.employee_number,p_department:department,p_job_grade:grade,
          p_service_years:Number(years),p_qualification:qualification,
          p_answers:questions.map(q=>({question_no:q.question_no,answer_value:answers[q.question_no]}))
        }); data=r.data; error=r.error;
      } else { throw new Error("لا توجد دالة حفظ مخصصة لهذا الاستبيان."); }
      if(error) throw error;
      const d1=avg(questions.filter(q=>q.domain_no===1).map(q=>answers[q.question_no]));
      const d2=avg(questions.filter(q=>q.domain_no===2).map(q=>answers[q.question_no]));
      const d3=avg(questions.filter(q=>q.domain_no===3).map(q=>answers[q.question_no]));
      const total=avg(questions.map(q=>answers[q.question_no]));
      setResult({d1,d2,d3,total,server:data}); setScreen("result");
    } catch(e:any){showAppAlert("فشل الحفظ",errText(e));}
    finally{setBusy(false);}
  };

  const updatePeriod = async () => {
    if(!employee) return;
    const validIso=(v:string)=>!v.trim() || !Number.isNaN(Date.parse(v));
    const startIso=periodStart.trim()?dateInputToIso(periodStart,false):null;
    const endIso=periodEnd.trim()?dateInputToIso(periodEnd,true):null;
    if((periodStart.trim()&&!startIso)||(periodEnd.trim()&&!endIso)){showAppAlert("صيغة التاريخ غير صحيحة","اكتب التاريخ بهذا الشكل: 1/1/2026");return;}
    if(startIso&&endIso&&new Date(endIso).getTime()<=new Date(startIso).getTime()){showAppAlert("الفترة غير صحيحة","تاريخ النهاية يجب أن يكون بعد تاريخ البداية.");return;}
    setBusy(true);
    try{
      const {error}=await supabase.rpc("set_survey_period",{
        p_employee_number:employee.employee_number,p_survey_id:adminSurveyId,
        p_start_at:startIso,p_end_at:endIso,p_is_enabled:periodEnabled
      });
      if(error) throw error;
      const list=await loadCatalog();
      const updatedSurvey=list.find(x=>x.id===adminSurveyId);
      if(updatedSurvey?.period){
        setPeriodStart(updatedSurvey.period.start_at?formatDateOnly(updatedSurvey.period.start_at):"");
        setPeriodEnd(updatedSurvey.period.end_at?formatDateOnly(updatedSurvey.period.end_at):"");
        setPeriodEnabled(!!updatedSurvey.period.is_enabled);
      }
      showAppAlert("تم الحفظ","تم تحديث فترة الاستبيان.");
      await loadAdmin(adminSurveyId,employee.employee_number);
    }catch(e:any){showAppAlert("تعذر تحديث الفترة",errText(e));}
    finally{setBusy(false);}
  };

  const exportCsv = async () => {
    if(!activeAdminSurvey) return;
    const qHeaders=(activeAdminSurvey.questions||[]).map(q=>`س${q.question_no}`);
    const header=["رقم الموظف","اسم الموظف","القسم","الدرجة الوظيفية","سنوات الخدمة","المؤهل","المجال الأول","المجال الثاني","المجال الثالث","المتوسط العام","تاريخ الإرسال",...qHeaders];
    const lines=adminRows.map(r=>{
      const answerMap:Record<number,number>={}; (r.answers||[]).forEach((a:any)=>{answerMap[Number(a.question_no)]=Number(a.answer_value);});
      return [r.employee_number,r.employee_name,r.department,r.job_grade,r.service_years,r.qualification,r.domain1_average,r.domain2_average,r.domain3_average,r.overall_average,r.submitted_at,...qHeaders.map((_,i)=>answerMap[i+1]??"")].map(escapeCsv).join(",");
    });
    const csv="\uFEFF"+[header.map(escapeCsv).join(","),...lines].join("\r\n");
    try{
      const path=(FileSystem.cacheDirectory||"")+`survey_${adminSurveyId}_${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(path,csv,{encoding:FileSystem.EncodingType.UTF8});
      if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(path,{mimeType:"text/csv",dialogTitle:"تصدير نتائج الاستبيان"});
      else showAppAlert("تم إنشاء الملف",path);
    }catch(e:any){showAppAlert("تعذر التصدير",errText(e));}
  };

  const exportPdf = async () => {
    if(!activeAdminSurvey) return;
    const rows=adminRows.map(r=>`<tr><td>${html(r.employee_number)}</td><td>${html(r.employee_name||"")}</td><td>${html(r.department)}</td><td>${Number(r.overall_average||0).toFixed(2)}</td><td>${html(new Date(r.submitted_at).toLocaleString("ar"))}</td></tr>`).join("");
    const doc=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>body{font-family:Arial;padding:24px;color:#20252b}h1{color:#9E1F24}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #ddd;padding:8px;text-align:right;font-size:11px}th{background:#f4f7fb}</style><h1>${html(activeAdminSurvey.survey_name)}</h1><p>عدد المشاركات: ${adminRows.length} | المتوسط العام: ${adminStats.overall.toFixed(2)} / 5</p><table><thead><tr><th>الرقم</th><th>الاسم</th><th>القسم</th><th>المتوسط</th><th>التاريخ</th></tr></thead><tbody>${rows}</tbody></table></html>`;
    try{const f=await Print.printToFileAsync({html:doc}); if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri,{mimeType:"application/pdf",dialogTitle:"تصدير تقرير PDF"}); else showAppAlert("تم إنشاء PDF",f.uri);}catch(e:any){showAppAlert("تعذر تصدير PDF",errText(e));}
  };

  const loadEmployees = async () => {
    if(!(systemAdmin || permissions.EMPLOYEES_VIEW))
      throw new Error("لا تملك صلاحية عرض ملفات الموظفين.");
    const {data,error}=await supabase
      .from("employees")
      .select("id,employee_number,employee_name,job_title,is_active")
      .order("employee_number",{ascending:true})
      .limit(1000);
    if(error) throw error;
    setEmployeesRows(data||[]);
    return data||[];
  };

  const openEmployeeManagement = async () => {
    if(!(systemAdmin || permissions.EMPLOYEES_VIEW)){
      showAppAlert("غير مصرح","لا تملك صلاحية عرض ملفات الموظفين.");
      return;
    }
    setBusy(true);
    try{
      await loadEmployees();
      setEmployeeSearch("");
      setSelectedEmployeeRecord(null);
      setScreen("employees");
    }catch(e:any){showAppAlert("تعذر تحميل الموظفين",errText(e));}
    finally{setBusy(false);}
  };

  const saveEmployeeRecord = async () => {
    if(!(systemAdmin || permissions.EMPLOYEES_UPDATE)){
      showAppAlert("غير مصرح","لا تملك صلاحية تعديل ملفات الموظفين.");
      return;
    }
    if(!selectedEmployeeRecord?.id){showAppAlert("اختر الموظف","حدد ملف الموظف المراد تعديله.");return;}
    setBusy(true);
    try{
      const {data:updatedRows,error}=await supabase.from("employees").update({
        job_title:editEmployeeJobTitle.trim()||null,
        is_active:editEmployeeActive
      }).eq("id",selectedEmployeeRecord.id).select("id");
      if(error) throw error;
      if(!updatedRows?.length) throw new Error("لم يتم تعديل السجل. تحقق من صلاحية EMPLOYEES_UPDATE وسياسة RLS.");
      const refreshed=await loadEmployees();
      const updated=refreshed.find((r:any)=>r.id===selectedEmployeeRecord.id)||null;
      setSelectedEmployeeRecord(updated);
      showAppAlert("تم الحفظ","تم تحديث بيانات الموظف بنجاح.");
    }catch(e:any){showAppAlert("تعذر حفظ بيانات الموظف",errText(e));}
    finally{setBusy(false);}
  };

  const filteredEmployees=employeesRows.filter((r:any)=>{
    const q=employeeSearch.trim().toLowerCase();
    return !q || String(r.employee_number||"").toLowerCase().includes(q) ||
      String(r.employee_name||"").toLowerCase().includes(q) ||
      String(r.job_title||"").toLowerCase().includes(q);
  }).slice(0,100);
  const activeEmployeesCount=employeesRows.filter((r:any)=>r.is_active===true).length;
  const inactiveEmployeesCount=employeesRows.length-activeEmployeesCount;

  const loadOrgStructureData = async () => {
    if(!orgStructureAdmin) throw new Error("هذه الشاشة متاحة للحساب المخوّل بإدارة الهيكل التنظيمي فقط.");
    const [unitsRes,employeesRes,positionsRes,directManagersRes]=await Promise.all([
      supabase.from("org_structure_units").select("id,unit_code,unit_name,unit_type,parent_unit_id,is_active").eq("is_active",true).order("unit_name",{ascending:true}),
      supabase.from("employees").select("id,employee_number,employee_name,job_title,is_active,org_unit_id").order("employee_number",{ascending:true}).limit(1000),
      supabase.from("org_structure_positions").select("id,unit_id,employee_id,position_code,is_active,valid_from,valid_until").eq("is_active",true),
      supabase.from("org_employee_direct_manager_v").select("employee_number,direct_manager_number,direct_manager_name,employee_unit_code,employee_unit_name,manager_role")
    ]);
    if(unitsRes.error) throw unitsRes.error;
    if(employeesRes.error) throw employeesRes.error;
    if(positionsRes.error) throw positionsRes.error;
    if(directManagersRes.error) console.warn("org_employee_direct_manager_v:",directManagersRes.error.message);
    setOrgUnits(unitsRes.data||[]);
    setOrgEmployees(employeesRes.data||[]);
    setOrgPositions(positionsRes.data||[]);
    setOrgDirectManagers(directManagersRes.error?[]:(directManagersRes.data||[]));
    if(!orgSelectedUnitCode && unitsRes.data?.length) setOrgSelectedUnitCode(String(unitsRes.data.find((u:any)=>u.unit_type==="ADMINISTRATION")?.unit_code||unitsRes.data[0].unit_code));
    return {units:unitsRes.data||[],employees:employeesRes.data||[],positions:positionsRes.data||[]};
  };

  const openOrgStructure = async () => {
    if(!orgStructureAdmin){showAppAlert("غير مصرح","لا تملك صلاحية إدارة الهيكل التنظيمي.");return;}
    setBusy(true);
    try{
      await loadOrgStructureData();
      setOrgPositionSearch("");setOrgDepartmentSearch("");
      setOrgSelectedPositionEmployee(null);setOrgSelectedDepartmentEmployee(null);
      setScreen("orgStructure");
    }catch(e:any){showAppAlert("تعذر تحميل الهيكل التنظيمي",errText(e));}
    finally{setBusy(false);}
  };

  const selectedOrgUnit=orgUnits.find((u:any)=>u.unit_code===orgSelectedUnitCode)||null;
  const orgUnitName=(unitId:any)=>String(orgUnits.find((u:any)=>u.id===unitId)?.unit_name||"غير محدد");
  const orgEmployeeById=(employeeId:any)=>orgEmployees.find((e:any)=>e.id===employeeId)||null;
  const selectedOrgPositionCode=selectedOrgUnit?.unit_type==="ADMINISTRATION"?"ADMIN_MANAGER":"DEPARTMENT_HEAD";
  const selectedOrgPosition=orgPositions.find((p:any)=>p.unit_id===selectedOrgUnit?.id&&p.position_code===selectedOrgPositionCode)||null;
  const selectedOrgPositionEmployee=selectedOrgPosition?orgEmployeeById(selectedOrgPosition.employee_id):null;
  const orgEmployeesInSelectedDepartment=selectedOrgUnit?.unit_type==="DEPARTMENT"?orgEmployees.filter((e:any)=>e.org_unit_id===selectedOrgUnit.id):[];
  const orgPositionEmployeeResults=orgEmployees.filter((e:any)=>e.is_active===true&&(
    !orgPositionSearch.trim()||String(e.employee_number||"").includes(orgPositionSearch.trim())||String(e.employee_name||"").toLowerCase().includes(orgPositionSearch.trim().toLowerCase())
  )).slice(0,35);
  const orgDepartmentEmployeeResults=orgEmployees.filter((e:any)=>e.is_active===true&&(
    !orgDepartmentSearch.trim()||String(e.employee_number||"").includes(orgDepartmentSearch.trim())||String(e.employee_name||"").toLowerCase().includes(orgDepartmentSearch.trim().toLowerCase())
  )).slice(0,45);

  const saveOrgPosition = async () => {
    if(!orgStructureAdmin||!selectedOrgUnit||!orgSelectedPositionEmployee){showAppAlert("بيانات ناقصة","اختر الوحدة التنظيمية والموظف أولاً.");return;}
    setBusy(true);
    try{
      const {error}=await supabase.rpc("assign_org_structure_position",{
        p_employee_number:String(orgSelectedPositionEmployee.employee_number),
        p_unit_code:String(selectedOrgUnit.unit_code),
        p_position_code:selectedOrgPositionCode
      });
      if(error) throw error;
      await loadOrgStructureData();
      setOrgSelectedPositionEmployee(null);setOrgPositionSearch("");
      showAppAlert("تم الحفظ",selectedOrgPositionCode==="ADMIN_MANAGER"?"تم تعيين مدير الإدارة بنجاح.":"تم تعيين رئيس القسم بنجاح.");
    }catch(e:any){showAppAlert("تعذر تعيين المسؤول",errText(e));}
    finally{setBusy(false);}
  };

  const removeOrgPosition = async () => {
    if(!orgStructureAdmin||!selectedOrgUnit||!selectedOrgPosition)return;
    const roleLabel=selectedOrgPositionCode==="ADMIN_MANAGER"?"مدير الإدارة":"رئيس القسم";
    showAppAlert("تأكيد إلغاء التعيين",`هل تريد إلغاء تعيين ${roleLabel} للوحدة: ${selectedOrgUnit.unit_name}؟`,[
      {text:"تراجع",style:"cancel"},
      {text:"إلغاء التعيين",style:"destructive",onPress:async()=>{
        setBusy(true);
        try{
          const {error}=await supabase.rpc("unassign_org_structure_position",{p_unit_code:selectedOrgUnit.unit_code,p_position_code:selectedOrgPositionCode});
          if(error) throw error;
          await loadOrgStructureData();
          showAppAlert("تم الحفظ","تم إلغاء التعيين.");
        }catch(e:any){showAppAlert("تعذر إلغاء التعيين",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };

  const assignOrgEmployeeToDepartment = async () => {
    if(!orgStructureAdmin||selectedOrgUnit?.unit_type!=="DEPARTMENT"||!orgSelectedDepartmentEmployee){showAppAlert("بيانات ناقصة","اختر قسمًا وموظفًا نشطًا.");return;}
    setBusy(true);
    try{
      const {error}=await supabase.rpc("set_employee_org_unit",{
        p_employee_number:String(orgSelectedDepartmentEmployee.employee_number),
        p_unit_code:String(selectedOrgUnit.unit_code)
      });
      if(error) throw error;
      await loadOrgStructureData();
      setOrgSelectedDepartmentEmployee(null);setOrgDepartmentSearch("");
      showAppAlert("تم الحفظ","تم ربط الموظف بالقسم المحدد. ستُحتسب تبعيته المباشرة وفق رئيس القسم المعين.");
    }catch(e:any){showAppAlert("تعذر ربط الموظف بالقسم",errText(e));}
    finally{setBusy(false);}
  };

  const removeOrgEmployeeFromDepartment = async (emp:any) => {
    if(!orgStructureAdmin||!emp?.employee_number)return;
    showAppAlert("تأكيد فك الارتباط",`هل تريد إلغاء ربط ${emp.employee_name} بالقسم الحالي؟`,[
      {text:"تراجع",style:"cancel"},
      {text:"فك الارتباط",style:"destructive",onPress:async()=>{
        setBusy(true);
        try{
          const {error}=await supabase.rpc("set_employee_org_unit",{p_employee_number:String(emp.employee_number),p_unit_code:null});
          if(error) throw error;
          await loadOrgStructureData();
          showAppAlert("تم الحفظ","تم فك ارتباط الموظف بالقسم.");
        }catch(e:any){showAppAlert("تعذر فك الارتباط",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };

  const loadWorkflowManagementData = async () => {
    if(!systemAdmin) throw new Error("هذه الشاشة متاحة لمدير النظام فقط.");
    const {data,error}=await supabase.rpc("get_workflow_management_data");
    if(error) throw error;
    const normalized=normalizeWorkflowData(data);
    if(!normalized.branches.length || !normalized.employees.length)
      throw new Error("تم الاتصال بدالة الإدارة، لكن بنية البيانات المستلمة غير مكتملة. يلزم مراجعة نتيجة الدالة قبل اعتماد الشاشة.");
    setWorkflowData(normalized);
    if(!workflowBranch && normalized.branches.length) setWorkflowBranch(branchCodeOf(normalized.branches[0]));
    return normalized;
  };

  const openWorkflowManagement = async () => {
    if(!systemAdmin){showAppAlert("غير مصرح","مسارات الموافقات متاحة لمدير النظام فقط.");return;}
    setBusy(true);
    try{await loadWorkflowManagementData();setWorkflowSearch("");setWorkflowSelectedEmployee(null);setScreen("workflow");}
    catch(e:any){showAppAlert("تعذر تحميل إدارة الموافقات",errText(e));}
    finally{setBusy(false);}
  };

  const saveEmployeeWorkflowAssignment = async () => {
    if(!workflowSelectedEmployee){showAppAlert("اختر الموظف","حدد الموظف المراد تعيين مدير مباشر له.");return;}
    if(!workflowBranch || !workflowManager){showAppAlert("بيانات ناقصة","حدد الفرع والمدير المباشر.");return;}
    setBusy(true);
    try{
      const {error}=await supabase.rpc("set_employee_workflow_assignment",{
        p_employee_number:employeeNoOf(workflowSelectedEmployee),p_branch_code:workflowBranch,p_manager_employee_number:workflowManager
      });
      if(error) throw error;
      await loadWorkflowManagementData();
      showAppAlert("تم الحفظ","تم تحديث الفرع والمدير المباشر للموظف.");
    }catch(e:any){showAppAlert("تعذر حفظ التعيين",errText(e));}
    finally{setBusy(false);}
  };

  const saveBulkWorkflowAssignments = async () => {
    const numbers=Array.from(new Set(workflowBulkSelectedEmployees.map(x=>String(x).trim()).filter(Boolean)));
    if(!workflowBulkManager){showAppAlert("اختر المدير","حدد المدير المباشر أولاً.");return;}
    if(!workflowBranch){showAppAlert("حدد الفرع","اختر الفرع الذي ستسند إليه المجموعة.");return;}
    if(!numbers.length){showAppAlert("حدد الموظفين","اختر موظفاً واحداً على الأقل.");return;}
    showAppAlert("تأكيد التعيين الجماعي",`سيتم إسناد ${numbers.length} موظفاً إلى المدير المحدد. هل تريد المتابعة؟`,[
      {text:"إلغاء",style:"cancel"},
      {text:"تأكيد",onPress:async()=>{
        setBusy(true);
        try{
          const {data,error}=await supabase.rpc("set_employee_workflow_assignments",{
            p_employee_numbers:numbers,p_branch_code:workflowBranch,p_manager_employee_number:workflowBulkManager
          });
          if(error) throw error;
          setWorkflowBulkSelectedEmployees([]);
          await loadWorkflowManagementData();
          showAppAlert("تم التعيين",`تم حفظ تعيين ${Number(data?.count)||numbers.length} موظفاً للمدير المحدد.`);
        }catch(e:any){showAppAlert("تعذر التعيين الجماعي",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };

  const changeManagerRole = async (person:any, enabled:boolean) => {
    const no=employeeNoOf(person); if(!no) return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc("set_workflow_manager_role",{p_employee_number:no,p_is_manager:enabled});
      if(error) throw error;
      await loadWorkflowManagementData();
      showAppAlert("تم التحديث",enabled?"تمت إضافة صلاحية المدير المباشر.":"تمت إزالة صلاحية المدير المباشر.");
    }catch(e:any){showAppAlert("تعذر تحديث المديرين",errText(e));}
    finally{setBusy(false);}
  };

  const saveBranchApprover = async () => {
    if(!workflowBranch || !workflowApproverEmployee){showAppAlert("بيانات ناقصة","حدد الفرع والموظف.");return;}
    setBusy(true);
    try{
      const {error}=await supabase.rpc("set_workflow_branch_approver",{
        p_branch_code:workflowBranch,p_role_code:workflowApproverRole,p_employee_number:workflowApproverEmployee
      });
      if(error) throw error;
      await loadWorkflowManagementData();
      showAppAlert("تم الحفظ","تم تحديث مسؤول المرحلة للفرع المحدد.");
    }catch(e:any){showAppAlert("تعذر تعيين المسؤول",errText(e));}
    finally{setBusy(false);}
  };

  const moduleTabCanReview=(key:string)=>{if(systemAdmin)return true;if(key==="grievances")return !!(permissions.GRIEVANCES_MANAGE||permissions.GRIEVANCES_INVESTIGATE||permissions.GRIEVANCES_DECIDE);if(key==="suggestions")return !!(permissions.IDEAS_REVIEW||permissions.IDEAS_IMPLEMENT);if(key==="services")return !!permissions.SERVICES_MANAGE;if(key==="assets")return !!(permissions.ASSETS_UPDATE||permissions.ASSETS_ASSIGN||permissions.ASSETS_MAINTAIN||permissions.ASSETS_MOVE||permissions.ASSETS_DISPOSE);return false;};
  const submitAssetRequest=async()=>{
    if(!assetRequestName.trim()||!assetRequestReason.trim()){
      showAppAlert("بيانات ناقصة","أدخل اسم الجهاز أو الأصل وسبب الاحتياج.");return;
    }
    setBusy(true);
    try{
      const r=await supabase.rpc("create_employee_asset_request",{
        p_asset_description:assetRequestName.trim(),
        p_reason:assetRequestReason.trim(),
        p_specifications:assetRequestSpecs.trim()||null
      });
      if(r.error) throw r.error;
      setAssetRequestName("");setAssetRequestReason("");setAssetRequestSpecs("");
      showAppAlert("تم تقديم الطلب","تم إرسال طلب العهدة إلى المدير المباشر.");
      setScreen("dashboard");
      await loadEmployeeRequests();
    }catch(e:any){showAppAlert("تعذر تقديم طلب العهدة",errText(e));}
    finally{setBusy(false);}
  };

  const printEmployeeRequest=async(r:any,stageLabel:string)=>{
    try{
      const esc=(v:any)=>String(v??"").replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));
      const value=(keys:string[],fallback="")=>pick(r,keys,fallback);
      const typeText=[r?.case_type,r?.request_type,r?.service_code,r?.service_type,r?.title,r?.service_name,r?.subject].filter(Boolean).join(" ");
      const isMaterialExit=/(خروج.{0,12}مواد|مواد.{0,12}خروج|MATERIAL.{0,12}EXIT|EXIT.{0,12}MATERIAL)/i.test(typeText);
      if(isMaterialExit){
        const permitNo=value(["case_number","request_number","permit_number"],"—");
        const permitDate=value(["created_at","request_date","date"],new Date().toISOString());
        const vehicle=value(["vehicle_number","vehicle_plate","plate_number","car_number"],"................................");
        const driver=value(["driver_name","driver_employee_name","driver"],"................................");
        const destination=value(["destination","delivery_destination","target_location"],"................................");
        const guard=value(["gate_guard_name","guard_name"],"................................");
        const materialsRaw=value(["materials_text","materials","description","reason","specifications","title"],"");
        const materials=Array.isArray(materialsRaw)?materialsRaw.map((m:any)=>typeof m==="string"?m:[m?.name,m?.quantity,m?.unit].filter(Boolean).join(" - ")).join("\n"):String(materialsRaw||"");
        const materialLines=(materials.split(/\r?\n/).filter(Boolean).length?materials.split(/\r?\n/).filter(Boolean):["","",""," "]).slice(0,6);
        const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>@page{size:A4;margin:16mm}body{font-family:Arial,sans-serif;color:#222;font-size:14px;line-height:1.9}.head{text-align:center;font-weight:bold;font-size:19px;line-height:1.7}.under{text-align:center;text-decoration:underline;font-weight:bold;margin:0 0 18px}.top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px}.number{font-size:20px;color:#a33}.title{text-align:center;border:2px solid #555;display:table;margin:0 auto 18px;padding:3px 18px;font-size:18px;font-weight:bold}.line{border-bottom:1px dotted #555;display:inline-block;min-width:190px;height:26px}.row{margin:10px 0}.materials{margin-top:8px}.material{height:31px;border-bottom:1px solid #999}.ref{text-align:left;margin-top:12px}.approvals{display:flex;justify-content:space-between;text-align:center;margin-top:24px;gap:12px}.approval{flex:1;font-weight:bold}.sign{border-bottom:1px solid #888;height:28px;margin-top:8px}.foot{font-size:10px;margin-top:35px;color:#555}</style></head><body><div class="head">الشركة اليمنية لصناعة الطلاء ومشتقاته المحدودة</div><div class="under">الشؤون الإدارية - النقيل</div><div class="top"><div>التاريخ: ${esc(formatDateOnly(permitDate))}<br>الرقم: <b class="number">${esc(permitNo)}</b></div><div></div></div><div class="title">تصريح خروج مواد</div><div class="row">الأخ / مراقب البوابة: <span class="line">${esc(guard)}</span></div><div class="row">يصرح بالخروج للسيارة رقم: <span class="line">${esc(vehicle)}</span> بقيادة الأخ / <span class="line">${esc(driver)}</span></div><div class="row">بعد التوجه إلى: <span class="line">${esc(destination)}</span> وعليها المواد التالية:</div><div class="materials">${materialLines.map((m:string)=>`<div class="material">${esc(m)}</div>`).join("")}</div><div class="ref">رقم المرجع: ${esc(value(["reference_number","reference_no","request_number"],"........................"))}</div><div style="text-align:center;margin-top:8px">صادرة من</div><div class="approvals"><div class="approval">الخدمات<div class="sign"></div></div><div class="approval">الإدارة المعنية<div class="sign"></div></div><div class="approval">المراجعة<div class="sign"></div></div><div class="approval">المدير المالي<div class="sign"></div></div></div><div class="foot">الأصل: الشؤون الإدارية &nbsp;&nbsp; صورة (1): الإدارة المعنية &nbsp;&nbsp; صورة (2): المراجعة</div></body></html>`;
        const file=await Print.printToFileAsync({html});
        if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri,{mimeType:"application/pdf",dialogTitle:"تصريح خروج مواد"});
        else await Print.printAsync({html});
        return;
      }
      const rows=[
        ["نوع الطلب",requestTypeLabel(r)],
        ["رقم الطلب",value(["case_number","request_number"],"—")],
        ["مقدم الطلب",value(["requester_employee_name","employee_name"],"—")],
        ["الرقم الوظيفي",value(["requester_employee_number","employee_number"],"—")],
        ["العنوان",value(["title","asset_description","subject"],"—")],
        ["التفاصيل",value(["description","reason","specifications"],"—")],
        ["الحالة",value(["status"],"—")],
        ["مرحلة العرض",stageLabel],
        ["تاريخ التقديم",formatDateOnly(value(["created_at"],""))]
      ];
      const html=`<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;direction:rtl;padding:28px;color:#20252b}h2{color:#9E1F24;text-align:center}table{width:100%;border-collapse:collapse;margin-top:24px}td{border:1px solid #ccc;padding:10px;vertical-align:top}td:first-child{font-weight:bold;width:30%;background:#f4f7fb}.foot{margin-top:35px;color:#68727d;font-size:12px;text-align:center}</style></head><body><h2>الشركة اليمنية لصناعة الطلاء ومشتقاته المحدودة</h2><h3 style="text-align:center">تفاصيل طلب موظف</h3><table>${rows.map(x=>`<tr><td>${esc(x[0])}</td><td>${esc(x[1])}</td></tr>`).join("")}</table><div class="foot">تم إنشاء هذه النسخة إلكترونياً من نظام الخدمات الإدارية</div></body></html>`;
      const file=await Print.printToFileAsync({html});
      if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri,{mimeType:"application/pdf",dialogTitle:"معاينة / طباعة الطلب"});
      else await Print.printAsync({html});
    }catch(e:any){showAppAlert("تعذر إنشاء PDF",errText(e));}
  };

  const requestTypeLabel=(r:any)=>{
    const type=String(r?.case_type||r?.request_type||"").toUpperCase();
    if(type==="ADMIN_SERVICE_REQUEST" && /PERMIT|تصريح/i.test(String(r?.service_code||r?.service_type||""))) return "تصريح";
    return ({GRIEVANCE:"شكوى",APPEAL:"تظلم",SUGGESTION:"مقترح",ASSET_REQUEST:"طلب عهدة",PERMIT:"تصريح",ADMIN_SERVICE_REQUEST:"طلب خدمة"} as Record<string,string>)[type]||"طلب موظف";
  };

  const decideRequestAtStage=async(r:any,decision:"APPROVED"|"REJECTED")=>{
    if(decision==="REJECTED"&&!String(moduleNotes||"").trim()){
      showAppAlert("ملاحظة الرفض","أدخل سبب الرفض في خانة الملاحظات أولاً.");return;
    }
    setBusy(true);
    try{
      if(String(r.case_type||"").toUpperCase()==="ADMIN_SERVICE_REQUEST"){
        const q=decision==="APPROVED"
          ?await supabase.rpc("approve_admin_service_request",{p_request_id:r.id})
          :await supabase.rpc("reject_admin_service_request",{p_request_id:r.id,p_reason:moduleNotes.trim()});
        if(q.error) throw q.error;
      }else{
        const q=await supabase.rpc("update_employee_workflow_task",{
          p_task_id:r.id,p_status:decision,
          p_action_note:moduleNotes.trim()||(decision==="APPROVED"?"تمت الموافقة":"تم الرفض")
        });
        if(q.error) throw q.error;
      }
      setModuleNotes("");
      showAppAlert("تم حفظ الإجراء",decision==="APPROVED"?"تم اعتماد الطلب وتحويله للمرحلة التالية.":"تم رفض الطلب وإيقاف مساره.");
      await loadEmployeeRequests();
    }catch(e:any){showAppAlert("تعذر تنفيذ الإجراء",errText(e));}
    finally{setBusy(false);}
  };

  const loadEmployeeRequests=async()=>{
    try{
      const {data,error}=await supabase.rpc("get_my_pending_employee_requests");
      if(error) throw error;
      const d=(data&&typeof data==="object")?data:{};
      const next={
        manager:Array.isArray(d.manager)?d.manager:[],
        services:Array.isArray(d.services)?d.services:[],
        review:Array.isArray(d.review)?d.review:[],
        is_manager:d.is_manager===true || d.is_manager==="true",
        is_services:d.is_services===true || d.is_services==="true",
        is_review:d.is_review===true || d.is_review==="true"
      };
      setEmployeeRequests(next);
      return next;
    }catch(e:any){
      setEmployeeRequests({manager:[],services:[],review:[],is_manager:false,is_services:false,is_review:false});
      return null;
    }
  };

  const loadRequestHub = async () => {
    if(!employee?.employee_number) return;
    setBusy(true);
    try{
      // لا نقرأ admin_service_requests مباشرة؛ سياسة RLS الحالية عليها
      // تتسبب في infinite recursion. نستخدم RPC المخصص للمستخدم بدلاً منها.
      const [workflowRes,servicesRes] = await Promise.all([
        // RPC بصلاحياته الداخلية لتجنب قراءة الجداول عبر سياسات RLS المتداخلة.
        supabase.rpc("get_my_pending_employee_requests"),
        supabase.rpc("get_admin_service_requests_for_user")
      ]);
      if(workflowRes.error) throw workflowRes.error;
      if(servicesRes.error) throw servicesRes.error;
      const workflowData=workflowRes.data&&typeof workflowRes.data==="object"?workflowRes.data:{};
      const workflowRows=[
        ...(Array.isArray(workflowData.manager)?workflowData.manager:[]),
        ...(Array.isArray(workflowData.services)?workflowData.services:[]),
        ...(Array.isArray(workflowData.review)?workflowData.review:[])
      ];
      const serviceRows=Array.isArray(servicesRes.data)?servicesRes.data:[];
      const rows:any[]=[];
      for(const r of workflowRows){
        rows.push({
          ...r,
          _source:"workflow",
          _type:String(r.case_type||r.request_type||"").toUpperCase(),
          _status:String(r.status||"").toUpperCase()
        });
      }
      for(const r of serviceRows){
        rows.push({
          ...r,
          _source:"admin_service",
          _type:"SERVICE_REQUEST",
          _status:String(r.status||r.request_status||"").toUpperCase(),
          title:r.title,
          case_number:r.request_number,
          current_stage:r.current_stage
        });
      }
      rows.sort((a,b)=>new Date(b.created_at||b.submission_date||0).getTime()-new Date(a.created_at||a.submission_date||0).getTime());
      setRequestHubRows(rows);
    }catch(e:any){
      showAppAlert("تعذر تحميل الطلبات",errText(e));
    }finally{setBusy(false);}
  };

  const requestHubTypeLabel=(r:any)=>{
    const t=String(r._type||r.case_type||"").toUpperCase();
    if(t==="ASSET_REQUEST") return "طلب عهدة";
    if(t==="GRIEVANCE") return "تقديم شكوى";
    if(t==="APPEAL") return "تقديم تظلم";
    if(t==="SUGGESTION") return "تقديم مقترح";
    if(t==="SERVICE_REQUEST"||t==="ADMIN_SERVICE_REQUEST"){
      const code=String(pick(r,["service_code","service_type","service_type_name","service_name"],"")).toUpperCase();
      if(/EXIT|خروج/.test(code)) return "طلب تصريح خروج";
      if(/ENTRY|دخول/.test(code)) return "طلب تصريح دخول";
      if(/PERMIT|تصريح/.test(code)) return "طلب تصريح";
      return "طلب خدمة إدارية";
    }
    return "طلب موظف";
  };

  const requestHubStatusLabel=(v:any)=>{
    const s=String(v||"").toUpperCase();
    const map:any={
      PENDING:"تحت المراجعة",OPENED:"تحت المراجعة",SUBMITTED:"تحت المراجعة",
      UNDER_REVIEW:"تحت المراجعة",MANAGER_APPROVED:"تم اعتماد المدير",
      SERVICES_PENDING:"تحت مراجعة الخدمات",REVIEW_PENDING:"تحت المراجعة النهائية",
      APPROVED:"مقبولة",COMPLETED:"مقبولة",CLOSED:"مغلقة",IMPLEMENTED:"منفذة",
      REJECTED:"مرفوضة",RETURNED:"معادة",CANCELLED:"ملغاة",IN_PROGRESS:"قيد التنفيذ"
    };
    return map[s]||String(v||"—");
  };

  const getStageStates=(r:any)=>{
    const s=String(r?._status||r?.status||"").toUpperCase();
    const stage=String(r?.current_stage||r?.stage||"").toUpperCase();
    const rejected=/REJECTED/.test(s);
    const approvedAll=/APPROVED|COMPLETED|CLOSED|IMPLEMENTED/.test(s);

    let manager:{label:string;color:string;bg:string}={label:"تحت المراجعة",color:"#B26A00",bg:"#FFF5E5"};
    let services:{label:string;color:string;bg:string}={label:"معلق",color:C.muted,bg:"#EEF0F3"};
    let review:{label:string;color:string;bg:string}={label:"معلق",color:C.muted,bg:"#EEF0F3"};

    if(rejected){
      if(/SERVICES/.test(stage)){
        manager={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
        services={label:"مرفوض",color:C.primary,bg:"#FDECEC"};
      }else if(/REVIEW|AUDIT/.test(stage)){
        manager={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
        services={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
        review={label:"مرفوض",color:C.primary,bg:"#FDECEC"};
      }else{
        manager={label:"مرفوض",color:C.primary,bg:"#FDECEC"};
      }
    }else if(approvedAll){
      manager={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
      services={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
      review={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
    }else if(/REVIEW_PENDING|REVIEW|AUDIT/.test(s)||/REVIEW|AUDIT/.test(stage)){
      manager={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
      services={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
      review={label:"تحت المراجعة",color:"#B26A00",bg:"#FFF5E5"};
    }else if(/MANAGER_APPROVED|SERVICES_PENDING|IN_PROGRESS/.test(s)||/SERVICES/.test(stage)){
      manager={label:"تم الاعتماد",color:C.success,bg:"#EAF7EF"};
      services={label:"تحت المراجعة",color:"#B26A00",bg:"#FFF5E5"};
    }

    return {manager,services,review};
  };

  const buildApprovalRouteSummary=(r:any)=>{
    const st=getStageStates(r);
    return `المسؤول المباشر: ${st.manager.label}  •  الخدمات الإدارية: ${st.services.label}  •  المراجعة: ${st.review.label}`;
  };

  const requestHubDepartmentOptions=useMemo(()=>Array.from(new Set(requestHubRows.map((r:any)=>String(pick(r,["department_name","department","requester_department","org_unit_name"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar")),[requestHubRows]);
  const requestHubDestinationOptions=useMemo(()=>Array.from(new Set(requestHubRows.map((r:any)=>String(pick(r,["destination","destination_name","to_location","location","route_name"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar")),[requestHubRows]);
  const requestHubServiceOptions=useMemo(()=>Array.from(new Set(requestHubRows.map((r:any)=>String(pick(r,["service_type","service_name","request_type","case_type","_type","title"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar")),[requestHubRows]);
  const requestHubActiveFilterCount=[requestHubStatus!=="ALL",!!requestHubFrom,!!requestHubTo,requestHubSort!=="NEWEST",requestHubDepartment!=="ALL",requestHubDestination!=="ALL",requestHubServiceType!=="ALL"].filter(Boolean).length;

  const requestHubFiltered=useMemo(()=>{
    const dateValue=(v:any)=>{if(!v)return 0;const d=new Date(v);if(!Number.isNaN(d.getTime()))return d.getTime();const m=String(v).match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);return m?new Date(Number(m[3]),Number(m[2])-1,Number(m[1])).getTime():0;};
    const from=dateValue(requestHubFrom),to=dateValue(requestHubTo);
    const filtered=requestHubRows.filter(r=>{
      const t=String(r._type||r.case_type||"").toUpperCase();
      const tabOk=requestHubTab==="ALL" ||
        (requestHubTab==="ASSET"&&t==="ASSET_REQUEST") ||
        (requestHubTab==="SERVICE"&&(t==="SERVICE_REQUEST"||t==="ADMIN_SERVICE_REQUEST")) ||
        (requestHubTab==="GRIEVANCE"&&t==="GRIEVANCE") ||
        (requestHubTab==="APPEAL"&&t==="APPEAL") ||
        (requestHubTab==="SUGGESTION"&&t==="SUGGESTION");
      const status=String(r._status||r.status||"").toUpperCase();
      const statusOk=requestHubStatus==="ALL" ||
        (requestHubStatus==="REVIEW"&&["PENDING","OPENED","SUBMITTED","UNDER_REVIEW","SERVICES_PENDING","REVIEW_PENDING","MANAGER_APPROVED"].includes(status)) ||
        (requestHubStatus==="APPROVED"&&["APPROVED","COMPLETED","CLOSED","IMPLEMENTED"].includes(status)) ||
        (requestHubStatus==="REJECTED"&&["REJECTED"].includes(status)) ||
        (requestHubStatus==="RETURNED"&&["RETURNED"].includes(status)) ||
        (requestHubStatus==="IN_PROGRESS"&&["IN_PROGRESS"].includes(status));
      const haystack=[r.title,r.subject,r.asset_description,r.case_number,r.request_number,r.requester_employee_name,r.requester_employee_number,r.description].map(x=>String(x||"")).join(" ").toLowerCase();
      const searchOk=!requestHubSearch.trim()||haystack.includes(requestHubSearch.trim().toLowerCase());
      const created=dateValue(pick(r,["created_at","submission_date"],null));
      const fromOk=!from||created>=from;const toOk=!to||created<=to+86399999;
      const department=String(pick(r,["department_name","department","requester_department","org_unit_name"],"")).trim();
      const destination=String(pick(r,["destination","destination_name","to_location","location","route_name"],"")).trim();
      const serviceType=String(pick(r,["service_type","service_name","request_type","case_type","_type","title"],"")).trim();
      const departmentOk=requestHubDepartment==="ALL"||department===requestHubDepartment;
      const destinationOk=requestHubDestination==="ALL"||destination===requestHubDestination;
      const serviceOk=requestHubServiceType==="ALL"||serviceType===requestHubServiceType;
      return tabOk&&statusOk&&searchOk&&fromOk&&toOk&&departmentOk&&destinationOk&&serviceOk;
    });
    return filtered.sort((a,b)=>{const da=dateValue(pick(a,["created_at","submission_date"],null)),db=dateValue(pick(b,["created_at","submission_date"],null));if(requestHubSort==="OLDEST")return da-db;if(requestHubSort==="STATUS")return String(a._status||a.status||"").localeCompare(String(b._status||b.status||""));return db-da;});
  },[requestHubRows,requestHubTab,requestHubStatus,requestHubSearch,requestHubFrom,requestHubTo,requestHubSort,requestHubDepartment,requestHubDestination,requestHubServiceType]);

  const loadPendingCounts=async()=>{const next={surveys:0,grievances:0,suggestions:0,services:0,assets:0};try{if(systemAdmin||permissions.SURVEYS_MANAGE){const r=await supabase.from("survey_control").select("survey_id").eq("is_enabled",true);next.surveys=r.error?0:(r.data?.length||0);}if(systemAdmin||moduleTabCanReview("grievances")){const r=await supabase.from("grievances").select("id",{count:"exact",head:true}).in("status",["SUBMITTED","UNDER_REVIEW","INVESTIGATION"]);next.grievances=r.error?0:(r.count||0);}if(systemAdmin||moduleTabCanReview("suggestions")){const r=await supabase.from("suggestions").select("id",{count:"exact",head:true}).in("status",["SUBMITTED","UNDER_REVIEW","REFERRED","APPROVED","IN_PROGRESS"]);next.suggestions=r.error?0:(r.count||0);}if(systemAdmin||moduleTabCanReview("services")){const r=await supabase.rpc("get_admin_service_requests_for_user");const rows=Array.isArray(r.data)?r.data:[];next.services=r.error?0:rows.filter((x:any)=>["SUBMITTED","MANAGER_APPROVED","SERVICES_PENDING","REVIEW_PENDING","IN_PROGRESS"].includes(String(x.status||"").toUpperCase())).length;}}catch(_e){}setPendingCounts(next);await loadEmployeeRequests();};
  useEffect(()=>{if(employee)loadPendingCounts();},[employee,systemAdmin,permissions]);

  const moduleConfig:any={
    assets:{title:"العهد والأصول",table:"assets",lookup:"asset_categories",view:"ASSETS_VIEW",access:["ASSETS_VIEW","ASSETS_CREATE","ASSETS_UPDATE","ASSETS_ASSIGN","ASSETS_MAINTAIN","ASSETS_MOVE","ASSETS_DISPOSE"],create:"ASSETS_CREATE",label:"الأصل",name:"asset_name"},
    grievances:{title:"الشكاوى والتظلمات",table:"grievances",lookup:"grievance_categories",view:"GRIEVANCES_VIEW",access:["GRIEVANCES_VIEW","GRIEVANCES_CREATE","GRIEVANCES_MANAGE","GRIEVANCES_INVESTIGATE","GRIEVANCES_DECIDE"],create:"GRIEVANCES_CREATE",label:"الشكوى",name:"subject"},
    suggestions:{title:"المقترحات",table:"suggestions",lookup:"suggestion_categories",view:"IDEAS_VIEW",access:["IDEAS_VIEW","IDEAS_CREATE","IDEAS_REVIEW","IDEAS_IMPLEMENT"],create:"IDEAS_CREATE",label:"المقترح",name:"title"},
    services:{title:"الخدمات الإدارية",table:"admin_service_requests",lookup:"admin_service_types",view:"SERVICES_VIEW",access:["SERVICES_VIEW","SERVICES_CREATE","SERVICES_MANAGE"],create:"SERVICES_CREATE",label:"الطلب",name:"title"}
  };

  const loadModuleData=async(key:"assets"|"grievances"|"suggestions"|"services")=>{
    const cfg=moduleConfig[key];
    let rows:any[]=[];
    if(key==="assets"){
      if(systemAdmin || permissions.ASSETS_VIEW){
        const q=await supabase.from("assets").select("*").order("created_at",{ascending:false}).limit(250);
        if(q.error) throw q.error; rows=q.data||[];
      }
      if(!systemAdmin && employee?.employee_number){
        const ae=await supabase.from("asset_assignments").select("*").eq("assignment_status","active").eq("employee_id",(employee as any).id||"").order("assigned_at",{ascending:false});
        if(!ae.error && ae.data?.length){
          const ids=ae.data.map((x:any)=>x.asset_id).filter(Boolean);
          if(ids.length){
            const ar=await supabase.from("assets").select("*").in("id",ids);
            if(!ar.error) rows=(ar.data||[]).map((a:any)=>({...a,_assignment:ae.data.find((x:any)=>String(x.asset_id)===String(a.id))}));
          }
        }
      }
    }else{
      let q:any;
      if(key==="services") q=await supabase.rpc("get_admin_service_requests_for_user");
      else q=await supabase.from(cfg.table).select("*").order("created_at",{ascending:false}).limit(250);
      if(q.error) throw q.error; rows=Array.isArray(q.data)?q.data:[];
    }
    const l=await supabase.from(cfg.lookup).select("*").limit(200);
    if(l.error && l.error.code!=="42P01") throw l.error;
    setModuleRows(rows);setModuleLookups(l.data||[]);
  };

  const openModule=async(key:"assets"|"grievances"|"suggestions"|"services"|"reports")=>{
    const allowed=systemAdmin || (key==="assets" && !!employee) || (key==="reports"?permissions.REPORTS_VIEW:moduleConfig[key].access.some((code:string)=>permissions[code]));
    if(!allowed){showAppAlert("غير مصرح","لا تملك صلاحية فتح هذه الوحدة.");return;}
    setActiveModule(key);setModuleSearch("");setModuleStatusFilter("ALL");setModuleSelected(null);setModuleShowForm(false);setGrievanceEntryChoice(null);setModuleRelatedRows([]);setModuleTab("mine");setBusy(true);
    try{
      if(key==="reports"){
        const views=["v_hr_dashboard_summary","v_hr_pending_approval_dashboard","v_admin_service_kpi","v_suggestions_kpi","v_grievances_kpi","v_grievance_investigation_kpi","v_admin_service_status","v_suggestions_status","v_grievances_status"];
        const entries=await Promise.all(views.map(async v=>{const {data,error}=await supabase.from(v).select("*").limit(100);if(error) return [v,[]] as [string,any[]];return [v,data||[]] as [string,any[]];}));
        setReportRows(Object.fromEntries(entries));
      }else await loadModuleData(key);
      setScreen("module");await loadPendingCounts();
    }catch(e:any){showAppAlert("تعذر فتح الوحدة",errText(e));}
    finally{setBusy(false);}
  };

  const resetModuleForm=()=>{
    setModuleTitle("");setModuleDescription("");setModuleType("");setModuleCategory("");setModuleExtra("");
    setModuleAnonymous(false);
    setGrievanceAttachment(null);setModuleBranch("ADMINISTRATION");setModuleRequiredDate("");setModuleActionRequested("");
    setModuleSelected(null);setModuleShowForm(false);setGrievanceEntryChoice(null);
  };

  const resolveServiceWorkflow=async()=>{
    const branch = moduleBranch === "NAQIL" ? "NAQIL" : "HEAD_OFFICE";
    let manager="", servicesApprover="", reviewApprover="";

    try{
      const ew=await supabase
        .from("employee_workflow_assignments")
        .select("manager_employee_id")
        .eq("employee_id",(employee as any)?.id||"")
        .eq("is_active",true)
        .lte("valid_from",new Date().toISOString().slice(0,10))
        .or("valid_until.is.null,valid_until.gte."+new Date().toISOString().slice(0,10))
        .order("valid_from",{ascending:false})
        .limit(1)
        .maybeSingle();
      if(!ew.error && ew.data?.manager_employee_id){
        const m=await supabase.from("employees").select("employee_number").eq("id",ew.data.manager_employee_id).eq("is_active",true).maybeSingle();
        if(!m.error) manager=String(m.data?.employee_number||"");
      }
    }catch(_e){}

    try{
      const b=await supabase.from("workflow_branches").select("id").eq("branch_code",branch).eq("is_active",true).maybeSingle();
      if(!b.error && b.data?.id){
        const ba=await supabase
          .from("workflow_branch_approvers")
          .select("role_code,user_id")
          .eq("branch_id",b.data.id)
          .eq("is_active",true);
        if(!ba.error){
          for(const a of ba.data||[]){
            const role=String(a.role_code||"");
            const uid=String(a.user_id||"");
            if(!uid) continue;
            const ep=await supabase.from("user_profiles").select("employee_id").eq("user_id",uid).maybeSingle();
            const eid=ep.data?.employee_id;
            if(!eid) continue;
            const ee=await supabase.from("employees").select("employee_number").eq("id",eid).eq("is_active",true).maybeSingle();
            const no=String(ee.data?.employee_number||"");
            if(role==="SERVICES_ADMIN" && !servicesApprover) servicesApprover=no;
            if(role==="REQUEST_AUDITOR" && !reviewApprover) reviewApprover=no;
          }
        }
      }
    }catch(_e){}

    return {branch,manager,servicesApprover,reviewApprover};
  };

  const routeCreatedCase=async(caseType:string,caseData:any,userId:string)=>{
    const caseId=String(pick(caseData,["id","case_id","grievance_id","suggestion_id"],""));
    const caseNumber=String(pick(caseData,["grievance_number","suggestion_number","case_number","request_number"],""));
    const title=String(pick(caseData,["subject","title"],"طلب موظف"));
    if(!caseId) throw new Error("تم إنشاء الطلب، لكن لم يتم إرجاع رقم السجل لربطه بالمدير المباشر.");

    const branchCode=moduleBranch === "NAQIL" ? "NAQIL" : "HEAD_OFFICE";
    const rr=await supabase.rpc("route_employee_case",{
      p_case_type:caseType,
      p_case_id:caseId,
      p_case_number:caseNumber,
      p_title:title,
      p_requester_employee_number:String(employee?.employee_number||""),
      p_requester_employee_name:String(employee?.employee_name||""),
      p_branch_code:branchCode
    });
    if(rr.error) throw rr.error;
    return rr.data;
  };

  const chooseGrievanceAttachment=async()=>{
    showAppAlert("إرفاق مرفق","اختر مصدر المرفق",[
      {text:"الكاميرا",onPress:async()=>{try{const p=await ImagePicker.requestCameraPermissionsAsync();if(!p.granted){showAppAlert("صلاحية الكاميرا","اسمح للتطبيق باستخدام الكاميرا من إعدادات الجهاز.");return;}const r=await ImagePicker.launchCameraAsync({mediaTypes:["images"],quality:0.8});if(!r.canceled&&r.assets?.[0])setGrievanceAttachment(r.assets[0]);}catch(e:any){showAppAlert("تعذر فتح الكاميرا",e?.message||"حدث خطأ غير متوقع.");}}},
      {text:"المعرض",onPress:async()=>{try{const p=await ImagePicker.requestMediaLibraryPermissionsAsync();if(!p.granted){showAppAlert("صلاحية المعرض","اسمح للتطبيق بالوصول إلى الصور من إعدادات الجهاز.");return;}const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],quality:0.8});if(!r.canceled&&r.assets?.[0])setGrievanceAttachment(r.assets[0]);}catch(e:any){showAppAlert("تعذر فتح المعرض",e?.message||"حدث خطأ غير متوقع.");}}},
      {text:"إلغاء",style:"cancel"}
    ]);
  };

  const executeSaveModuleRecord=async()=>{
    if(!moduleTitle.trim() && activeModule!=="assets"){showAppAlert("بيانات ناقصة","أدخل العنوان.");return;}
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){showAppAlert("انتهت الجلسة","سجل الدخول مرة أخرى.");return;}
    setBusy(true);
    try{
      if(activeModule==="assets"){
        if(!moduleCategory) throw new Error("اختر تصنيف الأصل.");
        if(!moduleExtra.trim()) throw new Error("أدخل رمز الأصل.");
        const r=await supabase.rpc("create_asset",{p_asset_code:moduleExtra.trim(),p_asset_name:moduleTitle.trim(),p_category_id:moduleCategory,p_asset_tag:null,p_description:moduleDescription.trim()||null,p_serial_number:null,p_manufacturer:null,p_model:null,p_purchase_date:null,p_purchase_cost:null,p_supplier_name:null,p_warranty_start_date:null,p_warranty_end_date:null,p_current_location_id:null,p_condition_status:"good",p_notes:null});
        if(r.error) throw r.error;
        setActionDialog({kind:"success",title:"تم الحفظ",message:"تم تسجيل الأصل بنجاح.",button:"موافق"});
      }else if(activeModule==="grievances"){
        if(!moduleCategory) throw new Error("اختر تصنيف الشكوى.");
        if(!moduleDescription.trim()) throw new Error("أدخل تفاصيل الشكوى.");
        const r=await supabase.rpc("create_grievance",{p_category_id:moduleCategory,p_grievance_type:moduleType||"GENERAL",p_subject:moduleTitle.trim(),p_description:moduleDescription.trim(),p_requested_action:moduleExtra.trim()||null,p_confidentiality_level:null,p_is_anonymous:moduleAnonymous,p_priority:null});
        if(r.error) throw r.error;
        let grievanceRow:any = Array.isArray(r.data)?r.data[0]:r.data;
        if(!grievanceRow?.id){
          const q=await supabase.from("grievances").select("id,grievance_number,subject,title").eq("created_by",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
          if(q.error) throw q.error; grievanceRow=q.data;
        }
        if(grievanceRow?.id){
          const ub=await supabase.from("grievances").update({branch_code:moduleBranch === "NAQIL" ? "NAQIL" : "HEAD_OFFICE"}).eq("id",grievanceRow.id);
          if(ub.error) throw ub.error;
        }
        await routeCreatedCase(grievanceEntryChoice==="APPEAL"?"APPEAL":"GRIEVANCE",grievanceRow,user.id);
        if(grievanceAttachment?.uri && grievanceRow?.id){
          try{
            const ext=String(grievanceAttachment.fileName||"photo.jpg").split(".").pop()||"jpg";
            const safeExt=ext.toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
            const path=`${user.id}/${String(grievanceRow.id)}/${Date.now()}.${safeExt}`;
            const blob=await (await fetch(grievanceAttachment.uri)).blob();
            const up=await supabase.storage.from("grievance-attachments").upload(path,blob,{contentType:grievanceAttachment.mimeType||"image/jpeg",upsert:false});
            if(up.error) throw up.error;
            const ar=await supabase.from("grievance_attachments").insert({grievance_id:grievanceRow.id,uploaded_by:user.id,file_name:grievanceAttachment.fileName||"مرفق",file_path:path,mime_type:grievanceAttachment.mimeType||"image/jpeg",file_size:grievanceAttachment.fileSize||null});
            if(ar.error) throw ar.error;
          }catch(attErr:any){
            console.warn("تعذر حفظ مرفق الشكوى:",attErr?.message||attErr);
            setGrievanceAttachment(null);
            setActionDialog({kind:"success",title:"تم تقديم الشكوى",message:"تم تحويل الشكوى إلى المدير المباشر، لكن تعذر حفظ المرفق. يمكنك إرفاقه لاحقاً.",button:"متابعة الطلبات"});
            return;
          }
        }
        setGrievanceAttachment(null);
        setActionDialog({kind:"success",title:"تم إرسال الطلب بنجاح",message:"تم تقديم الشكوى وتحويلها إلى المدير المباشر.",button:"متابعة الطلبات"});
      }else if(activeModule==="suggestions"){
        if(!moduleCategory) throw new Error("اختر تصنيف المقترح.");
        if(!moduleDescription.trim()) throw new Error("أدخل تفاصيل المقترح.");
        const cat=moduleLookups.find((x:any)=>String(x.id)===String(moduleCategory));
        const r=await supabase.rpc("create_suggestion",{p_category_code:String(pick(cat,["category_code"],moduleType||"GENERAL")),p_title:moduleTitle.trim(),p_description:moduleDescription.trim(),p_expected_benefit:moduleExtra.trim()||null,p_requested_action:moduleActionRequested||null,p_proposer_employee_id:(employee as any)?.id||null,p_department_id:(employee as any)?.department_id||null});
        if(r.error) throw r.error;
        let suggestionRow:any = Array.isArray(r.data)?r.data[0]:r.data;
        if(!suggestionRow?.id){
          const q=await supabase.from("suggestions").select("id,suggestion_number,title").eq("created_by",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
          if(q.error) throw q.error; suggestionRow=q.data;
        }
        if(suggestionRow?.id){
          const ub=await supabase.from("suggestions").update({branch_code:moduleBranch === "NAQIL" ? "NAQIL" : "HEAD_OFFICE"}).eq("id",suggestionRow.id);
          if(ub.error) throw ub.error;
        }
        await routeCreatedCase("SUGGESTION",suggestionRow,user.id);
        setActionDialog({kind:"success",title:"تم إرسال الطلب بنجاح",message:"تم تقديم المقترح وتحويله إلى المدير المباشر.",button:"متابعة الطلبات"});
      }else if(activeModule==="services"){
        if(!moduleCategory) throw new Error("اختر نوع الخدمة.");
        if(!moduleDescription.trim()) throw new Error("أدخل تفاصيل الطلب.");
        const st=moduleLookups.find((x:any)=>String(x.id)===String(moduleCategory));
        const wf=await resolveServiceWorkflow();
        const r=await supabase.rpc("create_admin_service_request",{
          p_service_code:String(pick(st,["service_code"],"OTHER")),p_title:moduleTitle.trim(),p_description:moduleDescription.trim(),
          p_requester_employee_number:String(employee?.employee_number||""),p_branch_code:wf.branch,p_manager_employee_number:wf.manager||null,
          p_services_approver_employee_number:wf.servicesApprover||null,p_review_approver_employee_number:wf.reviewApprover||null,
          p_required_date:moduleRequiredDate.trim()||null
        });
        if(r.error) throw r.error;
        setActionDialog({kind:"success",title:"تم إرسال الطلب بنجاح",message:"تم تقديم طلب الخدمة وتحويله إلى مسار الموافقات.",button:"متابعة الطلبات"});
      }
      resetModuleForm();await loadModuleData(activeModule as any);
    }catch(e:any){showAppAlert("تعذر حفظ الطلب",errText(e));}
    finally{setBusy(false);}
  };


  const saveModuleRecord=()=>{
    const title=activeModule==="grievances"?(grievanceEntryChoice==="APPEAL"?"تأكيد إرسال التظلم":"تأكيد إرسال الشكوى"):activeModule==="suggestions"?"تأكيد إرسال المقترح":activeModule==="services"?"تأكيد إرسال طلب الخدمة":"تأكيد حفظ الأصل";
    const message=activeModule==="assets"?`سيتم حفظ الأصل «${moduleTitle||"بدون اسم"}». هل تريد المتابعة؟`:`سيتم إرسال «${moduleTitle||moduleConfig[activeModule]?.title||"الطلب"}» إلى مسار الاعتماد. هل تريد المتابعة؟`;
    setActionDialog({kind:"confirm",title,message,button:activeModule==="assets"?"حفظ الأصل":"إرسال الطلب",onConfirm:async()=>{setActionDialog(null);await executeSaveModuleRecord();}});
  };

  const runModuleAction=async(action:string)=>{
    if(!moduleSelected?.id){showAppAlert("حدد السجل","اختر سجلاً أولاً.");return;}
    const {data:{user}}=await supabase.auth.getUser();if(!user)return;
    setBusy(true);
    try{
      if(activeModule==="assets"){
        let error:any=null;
        if(action==="assign"){
          if(!moduleEmployeeNo.trim()) throw new Error("أدخل الرقم الوظيفي للمستلم.");
          const empQ=await supabase.from("employees").select("id").eq("employee_number",moduleEmployeeNo.trim()).eq("is_active",true).maybeSingle();
          if(empQ.error) throw empQ.error;if(!empQ.data) throw new Error("لم يتم العثور على موظف نشط بهذا الرقم.");
          const r=await supabase.rpc("assign_asset",{p_asset_id:moduleSelected.id,p_employee_id:empQ.data.id,p_expected_return_date:null,p_handover_document_id:null,p_notes:moduleNotes||null});error=r.error;
        }else if(action==="return"){
          const a=await supabase.from("asset_assignments").select("id").eq("asset_id",moduleSelected.id).eq("assignment_status","active").order("assigned_at",{ascending:false}).limit(1).maybeSingle();
          if(a.error) throw a.error;if(!a.data) throw new Error("لا توجد عهدة نشطة لهذا الأصل.");
          const r=await supabase.rpc("return_asset",{p_assignment_id:a.data.id,p_condition_status:moduleCondition,p_missing_parts:null,p_damage_description:moduleNotes||null,p_notes:moduleNotes||null,p_document_id:null});error=r.error;
        }else if(action==="move"){
          if(!moduleEmployeeNo.trim()) throw new Error("أدخل الرقم الوظيفي للموظف الجديد.");
          const empQ=await supabase.from("employees").select("id").eq("employee_number",moduleEmployeeNo.trim()).eq("is_active",true).maybeSingle();
          if(empQ.error) throw empQ.error;if(!empQ.data) throw new Error("الموظف الجديد غير موجود.");
          const r=await supabase.rpc("move_asset",{p_asset_id:moduleSelected.id,p_to_location_id:null,p_to_employee_id:empQ.data.id,p_reference_type:"APP",p_reference_id:null,p_movement_reason:moduleNotes||"نقل عهدة"});error=r.error;
        }else if(action==="maintenance"){
          const r=await supabase.rpc("record_asset_maintenance",{p_asset_id:moduleSelected.id,p_maintenance_type:"GENERAL",p_problem_description:moduleNotes||"صيانة دورية",p_work_description:null,p_service_provider:null,p_start_date:new Date().toISOString().slice(0,10),p_end_date:null,p_estimated_cost:moduleCost?Number(moduleCost):null,p_actual_cost:null,p_maintenance_status:"open",p_warranty_covered:false,p_notes:moduleNotes||null});error=r.error;
        }else if(action==="inspection"){
          const r=await supabase.rpc("record_asset_inspection",{p_asset_id:moduleSelected.id,p_inspection_type:"PERIODIC",p_inspection_date:new Date().toISOString().slice(0,10),p_condition_status:moduleCondition,p_findings:moduleNotes||null,p_recommended_action:null,p_next_inspection_date:null,p_document_id:null});error=r.error;
        }else if(action==="dispose"){
          const r=await supabase.rpc("dispose_asset",{p_asset_id:moduleSelected.id,p_disposal_type:"other",p_disposal_reason:moduleNotes,p_approval_date:new Date().toISOString().slice(0,10),p_disposal_date:new Date().toISOString().slice(0,10),p_disposal_value:moduleCost?Number(moduleCost):null,p_disposal_recipient:null,p_document_id:null,p_notes:moduleNotes});error=r.error;
        }
        if(error) throw error;
      }else if(activeModule==="grievances"){
        if(action==="new_investigation"){
          const payload={grievance_id:moduleSelected.id,investigation_number:`INV-${Date.now()}`,investigation_title:`التحقيق في ${moduleSelected.subject||moduleSelected.grievance_number||"التظلم"}`,investigation_scope:moduleNotes||moduleSelected.description||null,assigned_investigator:user.id,investigation_status:"ASSIGNED",created_by:user.id};
          const r=await supabase.from("grievance_investigations").insert(payload).select("*").single();if(r.error) throw r.error;
        }else if(action==="start_investigation"){
          const r=await supabase.rpc("start_grievance_investigation",{p_investigation_id:moduleSelected.id});if(r.error) throw r.error;
        }else if(action==="complete_investigation"){
          if(!investigationFindings.trim()) throw new Error("أدخل نتائج التحقيق.");
          const r=await supabase.rpc("complete_grievance_investigation",{p_investigation_id:moduleSelected.id,p_findings:investigationFindings,p_recommendations:investigationRecommendations,p_conclusion:investigationConclusion});if(r.error) throw r.error;
        }
      }else if(activeModule==="suggestions"){
        const allowed=["UNDER_REVIEW","APPROVED","REJECTED","REFERRED","IN_PROGRESS","IMPLEMENTED","CLOSED"];
        if(!allowed.includes(action)) throw new Error("حالة المقترح غير معتمدة.");
        const r=await supabase.from("suggestions").update({status:action,updated_by:user.id,updated_at:new Date().toISOString(),management_decision:moduleNotes||moduleSelected.management_decision||null,decision_date:["APPROVED","REJECTED","REFERRED"].includes(action)?new Date().toISOString():moduleSelected.decision_date}).eq("id",moduleSelected.id).select("id");
        if(r.error) throw r.error;if(!r.data?.length) throw new Error("لم يتم تحديث المقترح؛ تحقق من صلاحيات المراجعة.");
      }else if(activeModule==="services"){
        if(action==="approve"){
          const r=await supabase.rpc("approve_admin_service_request",{p_request_id:moduleSelected.id});if(r.error) throw r.error;
        }else if(action==="reject"){
          const r=await supabase.rpc("reject_admin_service_request",{p_request_id:moduleSelected.id,p_reason:moduleNotes||"مرفوض"});if(r.error) throw r.error;
        }else if(action==="return"){
          const r=await supabase.rpc("return_admin_service_request",{p_request_id:moduleSelected.id,p_reason:moduleNotes||"إعادة للموظف"});if(r.error) throw r.error;
        }else if(action==="start"){
          const r=await supabase.rpc("start_admin_service_execution",{p_request_id:moduleSelected.id});if(r.error) throw r.error;
        }else if(action==="complete"){
          const r=await supabase.rpc("complete_admin_service_request",{p_request_id:moduleSelected.id,p_execution_notes:moduleNotes||null,p_final_result:moduleNotes||null});if(r.error) throw r.error;
        }else if(action==="close"){
          const r=await supabase.rpc("close_admin_service_request",{p_request_id:moduleSelected.id});if(r.error) throw r.error;
        }
      }
      showAppAlert("تم التنفيذ","تم حفظ الإجراء بنجاح.");
      await loadModuleData(activeModule as any);
    }catch(e:any){showAppAlert("تعذر تنفيذ الإجراء",errText(e));}
    finally{setBusy(false);}
  };

  const refreshModule=async()=>{if(activeModule==="reports"){await openModule("reports");}else{setBusy(true);try{await loadModuleData(activeModule as any);}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}};

  const moduleDestinationOptions=Array.from(new Set(moduleRows.map((r:any)=>String(pick(r,["destination","destination_name","to_location","location","route_name"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar"));
  const moduleDepartmentOptions=Array.from(new Set(moduleRows.map((r:any)=>String(pick(r,["department_name","department","requester_department","org_unit_name"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar"));
  const moduleServiceOptions=Array.from(new Set(moduleRows.map((r:any)=>String(pick(r,["service_type","service_name","request_type","case_type","_type"],"")).trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"ar"));
  const filteredModuleRows=moduleRows.filter((r:any)=>{
    const q=moduleSearch.trim().toLowerCase();
    const searchOk=!q||JSON.stringify(r).toLowerCase().includes(q);
    const st=String(pick(r,["status","asset_status","assignment_status","condition_status"],"")).toUpperCase();
    const statusOk=moduleStatusFilter==="ALL" ||
      (moduleStatusFilter==="REVIEW"&&["PENDING","OPENED","SUBMITTED","UNDER_REVIEW","SERVICES_PENDING","REVIEW_PENDING","MANAGER_APPROVED","INVESTIGATION","REFERRED","IN_PROGRESS"].includes(st)) ||
      (moduleStatusFilter==="APPROVED"&&["APPROVED","COMPLETED","CLOSED","IMPLEMENTED","ACTIVE","GOOD"].includes(st)) ||
      (moduleStatusFilter==="REJECTED"&&["REJECTED","DAMAGED"].includes(st));
    const created=parseDateValue(pick(r,["created_at","submission_date","assigned_at","updated_at"],null));
    const from=parseDateValue(moduleFrom),to=parseDateValue(moduleTo);
    const dateOk=(!from||created>=from)&&(!to||created<=to+86399999);
    const destination=String(pick(r,["destination","destination_name","to_location","location","route_name"],"")).trim();
    const service=String(pick(r,["service_type","service_name","request_type","case_type","_type"],"")).trim();
    const department=String(pick(r,["department_name","department","requester_department","org_unit_name"],"")).trim();
    return searchOk&&statusOk&&dateOk&&(moduleDestination==="ALL"||destination===moduleDestination)&&(moduleDepartment==="ALL"||department===moduleDepartment)&&(moduleServiceType==="ALL"||service===moduleServiceType);
  }).sort((a:any,b:any)=>{const da=parseDateValue(pick(a,["created_at","submission_date","assigned_at","updated_at"],null)),db=parseDateValue(pick(b,["created_at","submission_date","assigned_at","updated_at"],null));return moduleSort==="OLDEST"?da-db:moduleSort==="STATUS"?String(pick(a,["status","asset_status"],"")).localeCompare(String(pick(b,["status","asset_status"],""))):db-da;});

  const selectModuleRow=async(r:any)=>{
    setModuleSelected(r);setModuleRelatedRows([]);
    if(activeModule==="assets"){
      const q=await supabase.from("asset_assignments").select("*").eq("asset_id",r.id).order("assigned_at",{ascending:false});
      if(!q.error)setModuleRelatedRows(q.data||[]);
    }
    if(activeModule==="grievances"){
      const q=await supabase.from("grievance_investigations").select("*").eq("grievance_id",r.id).order("created_at",{ascending:false});
      if(!q.error)setModuleRelatedRows(q.data||[]);
    }
  };

  const filteredWorkflowEmployees=workflowData.employees.filter((r:any)=>{
    const q=workflowSearch.trim().toLowerCase();
    return !q || employeeNoOf(r).toLowerCase().includes(q) || employeeNameOf(r).toLowerCase().includes(q);
  });
  const filteredBulkEmployees=workflowData.employees.filter((r:any)=>{
    const q=workflowBulkEmployeeSearch.trim().toLowerCase();
    return !q || employeeNoOf(r).toLowerCase().includes(q) || employeeNameOf(r).toLowerCase().includes(q);
  });
  const filteredBulkManagers=workflowData.managers.filter((r:any)=>{
    const q=workflowBulkManagerSearch.trim().toLowerCase();
    return !q || employeeNoOf(r).toLowerCase().includes(q) || employeeNameOf(r).toLowerCase().includes(q);
  });
  const managerNumbers=new Set(workflowData.managers.map((r:any)=>employeeNoOf(r)));

  const canSeeEmployeeRequestsHub = Boolean(
    systemAdmin ||
    employeeRequests.is_manager ||
    employeeRequests.is_services ||
    employeeRequests.is_review ||
    employeeRequests.manager.length ||
    employeeRequests.services.length ||
    employeeRequests.review.length
  );

  const performanceTypeLabels:any={ANNUAL:"التقييم السنوي",IDEAL_EMPLOYEE:"تقييم الموظف المثالي",UNKNOWN_SOLDIER:"تقييم الجندي المجهول",WORKERS_NEW_EMPLOYEE:"تقييم العمال والموظف الجديد"};
  const performanceRoleLabels:any={SELF:"التقييم الذاتي",MANAGER:"الرئيس المباشر",PEER:"الزملاء",SUBORDINATE:"المرؤوسون"};
  const performanceTaskRoleOptions:any[]=[["SUBORDINATE","تقييم الموظفين"],["MANAGER","تقييم الرئيس المباشر"],["PEER","تقييم الزملاء"],["SELF","التقييم الذاتي"]];
  const performanceResultRoleOptions:any[]=[["MANAGER","نتيجة تقييم الرئيس المباشر"],["SUBORDINATE","نتائج تقييم المرؤوسين"],["PEER","نتائج تقييم الزملاء"],["SELF","نتيجة التقييم الذاتي"]];
  const performanceAdminRoleOptions:any[]=[["SUBORDINATE","نتائج تقييم المرؤوسين"],["MANAGER","نتائج تقييم الرؤساء"],["PEER","نتائج تقييم الزملاء"],["SELF","نتائج التقييم الذاتي"]];
  const performanceFormTypeLabels:any={LEADERSHIP_SUPERVISORY:"قيادية وإشرافية",SALES_MARKETING:"بيعية وتسويقية",ADMINISTRATIVE:"إدارية",NON_ADMINISTRATIVE:"غير إدارية"};
  const normalizePerformanceRows=(data:any)=>Array.isArray(data)?data:(Array.isArray(data?.tasks)?data.tasks:(Array.isArray(data?.results)?data.results:(data?[data]:[])));
  const performanceRoleField:any={SELF:"self_score",MANAGER:"manager_score",PEER:"peer_score",SUBORDINATE:"subordinate_score"};
  const performanceRoleScoreFromDetails=(rows:any[],role:string)=>{
    const field=performanceRoleField[role];
    const usable=(rows||[]).filter((r:any)=>r?.[field]!==null&&r?.[field]!==undefined&&Number.isFinite(Number(r[field])));
    const weightTotal=usable.reduce((a:number,r:any)=>a+(Number(r.criterion_weight)||1),0);
    return weightTotal?usable.reduce((a:number,r:any)=>a+Number(r[field])*(Number(r.criterion_weight)||1),0)/weightTotal:null;
  };
  const performanceAdminRoleScore=(row:any,role:string)=>{
    const direct=row?.role_scores?.[role];
    if(direct!==undefined&&direct!==null&&Number.isFinite(Number(direct))) return Number(direct);
    return performanceRoleScoreFromDetails(asArray(row?.criteria_details),role);
  };
  const performanceDetailsForCycle=(cycleId:string)=>performanceResultDetails.filter((r:any)=>String(r.cycle_id)===String(cycleId));
  const groupedMyPerformanceResults=()=>{
    const groups:any[]=[];
    for(const row of performanceResultDetails){
      const id=String(row.cycle_id);
      let group=groups.find((g:any)=>g.cycle_id===id);
      if(!group){group={cycle_id:id,cycle_name:row.cycle_name,evaluation_type:row.evaluation_type,total_score:row.total_score,percentage:row.percentage,details:[]};groups.push(group);}
      group.details.push(row);
    }
    return groups;
  };
  const openPerformance=async()=>{
    setBusy(true);
    try{
      const [tasksRes,resultsRes,statusRes,detailsRes]=await Promise.all([
        supabase.rpc("get_my_performance_tasks"),
        supabase.rpc("get_my_performance_results"),
        supabase.rpc("get_my_performance_cycle_status"),
        supabase.rpc("get_my_performance_result_details")
      ]);
      if(tasksRes.error) throw tasksRes.error;
      if(resultsRes.error) throw resultsRes.error;
      if(statusRes.error) throw statusRes.error;
      if(detailsRes.error) throw detailsRes.error;
      setPerformanceTasks(normalizePerformanceRows(tasksRes.data));
      setPerformanceResults(normalizePerformanceRows(resultsRes.data));
      setPerformanceCycleStatus(normalizePerformanceRows(statusRes.data)[0]||null);
      setPerformanceResultDetails(normalizePerformanceRows(detailsRes.data));
      setSelectedPerformanceTask(null);setPerformanceAnswers({});
      if(systemAdmin){
        const cycles=await loadPerformanceCycles();
        setSelectedAdminCycleId(cycles.find((c:any)=>c.status==="OPEN")?.id||cycles[0]?.id||"");
      }
      setScreen("performanceHub");
    }catch(e:any){showAppAlert("تعذر تحميل تقييمات الأداء",errText(e));}
    finally{setBusy(false);}
  };
  const performanceCriteria=(task:any)=>{
    const raw=pick(task,["criteria","evaluation_criteria","questions"],[]);
    if(Array.isArray(raw)) return raw;
    if(typeof raw==="string"){try{const parsed=JSON.parse(raw);return Array.isArray(parsed)?parsed:[];}catch(_e){return [];}}
    return [];
  };
  const performanceFormType=(task:any)=>{
    const direct=pick(task,["target_form_type","form_type"],null);
    if(direct) return String(direct);
    const criterion=performanceCriteria(task).find((item:any)=>pick(item,["target_form_type","form_type"],null));
    return String(pick(criterion,["target_form_type","form_type"],""));
  };
  const performanceFormTypeLabel=(task:any)=>{
    const code=performanceFormType(task);
    return code?(performanceFormTypeLabels[code]||code):"غير محددة (تكليف سابق)";
  };
  const isPerformanceFormAdmin = systemAdmin && String(employee?.employee_number||"") === "100766";
  const formTypeOptions:any[]=[["LEADERSHIP_SUPERVISORY","قيادية وإشرافية"],["SALES_MARKETING","بيعية وتسويقية"],["ADMINISTRATIVE","إدارية"],["NON_ADMINISTRATIVE","غير إدارية"]];
  const loadPerformanceFormAdmin = async () => {
    if(!isPerformanceFormAdmin) throw new Error("لوحة تصنيف الاستمارات متاحة لحساب مسؤول النظام 100766 فقط.");
    const [unitsRes,employeesRes,individualRes,rulesRes,batchesRes,historyRes]=await Promise.all([
      supabase.from("org_structure_units").select("id,unit_code,unit_name,unit_type,parent_unit_id,is_active").eq("is_active",true).order("unit_name"),
      supabase.from("employees").select("id,employee_number,employee_name,org_unit_id,is_active").eq("is_active",true).order("employee_number").limit(1000),
      supabase.from("employee_performance_form_assignments").select("employee_id,form_type"),
      supabase.from("performance_form_assignment_rules").select("id,scope_type,org_unit_id,form_type,is_active").eq("is_active",true),
      supabase.from("performance_form_assignment_batches").select("id,batch_name,form_type,is_active").eq("is_active",true),
      supabase.from("performance_form_assignment_history").select("*").order("changed_at",{ascending:false}).limit(100)
    ]);
    for(const r of [unitsRes,employeesRes,individualRes,rulesRes,batchesRes,historyRes]) if(r.error) throw r.error;
    setFormAdminUnits(unitsRes.data||[]);setFormAdminEmployees(employeesRes.data||[]);setFormAdminIndividual(individualRes.data||[]);setFormAdminRules(rulesRes.data||[]);setFormAdminBatches(batchesRes.data||[]);setFormAdminHistory(historyRes.data||[]);
    return true;
  };
  const openPerformanceFormAdmin = async () => {
    if(!isPerformanceFormAdmin){showAppAlert("غير مصرح","هذه اللوحة مخصصة لحساب 100766 فقط.");return;}
    setBusy(true);try{await loadPerformanceFormAdmin();setFormAdminTab("ASSIGN");setFormAdminScope("INDIVIDUAL");setFormAdminSelectedEmployee(null);setFormAdminSelectedEmployees([]);setFormAdminSelectedBatch(null);setFormAdminSelectedUnit(null);setScreen("performanceFormsAdmin");}catch(e:any){showAppAlert("تعذر فتح لوحة التصنيف",errText(e));}finally{setBusy(false);}
  };
  const formAdminEmployeeName=(id:string)=>{const e=formAdminEmployees.find((x:any)=>x.id===id);return e?`${e.employee_name} (${e.employee_number})`:id;};
  const formAdminUnitName=(id:string)=>String(formAdminUnits.find((x:any)=>x.id===id)?.unit_name||id);
  const getFormAdminActor=async()=>{const {data,error}=await supabase.auth.getUser();if(error)throw error;if(!data.user?.id)throw new Error("انتهت جلسة الدخول، يرجى تسجيل الدخول مجددًا.");return data.user.id;};
  const saveIndividualFormAssignment=async()=>{
    if(!isPerformanceFormAdmin||!formAdminSelectedEmployee){showAppAlert("بيانات ناقصة","اختر الموظف أولاً.");return;}
    setBusy(true);try{
      const actor=await getFormAdminActor();
      const {error}=await supabase.from("employee_performance_form_assignments").upsert({employee_id:formAdminSelectedEmployee.id,form_type:formAdminFormType,assigned_by:actor,updated_by:actor},{onConflict:"employee_id"});
      if(error)throw error;await loadPerformanceFormAdmin();showAppAlert("تم الحفظ","تم حفظ تصنيف الاستمارة للموظف. وله الأولوية على التصنيفات العامة.");
    }catch(e:any){showAppAlert("تعذر حفظ التصنيف",errText(e));}finally{setBusy(false);}
  };
  const removeIndividualFormAssignment=async(employeeId:string)=>{
    showAppAlert("تأكيد الإلغاء","سيتم حذف التخصيص الفردي، وسيعود الموظف إلى التصنيف الموروث من المجموعة أو القسم أو الإدارة.",[
      {text:"تراجع",style:"cancel"},{text:"إلغاء التخصيص",style:"destructive",onPress:async()=>{setBusy(true);try{const {error}=await supabase.from("employee_performance_form_assignments").delete().eq("employee_id",employeeId);if(error)throw error;await loadPerformanceFormAdmin();}catch(e:any){showAppAlert("تعذر الإلغاء",errText(e));}finally{setBusy(false);}}}
    ]);
  };
  const saveFormGroup=async()=>{
    if(!isPerformanceFormAdmin||!formAdminSelectedEmployees.length){showAppAlert("بيانات ناقصة","حدد موظفًا واحدًا على الأقل للمجموعة.");return;}
    setBusy(true);try{
      const actor=await getFormAdminActor();
      const name=formAdminBatchName.trim()||`مجموعة ${new Date().toLocaleDateString("ar-YE")}`;
      const {data:batch,error:batchError}=await supabase.from("performance_form_assignment_batches").insert({batch_name:name,form_type:formAdminFormType,is_active:true,assigned_by:actor,updated_by:actor}).select("id").single();
      if(batchError)throw batchError;
      for(const employeeId of formAdminSelectedEmployees){
        const {error:deactivateError}=await supabase.from("performance_form_assignment_batch_members").update({is_active:false,updated_by:actor}).eq("employee_id",employeeId).eq("is_active",true);
        if(deactivateError)throw deactivateError;
      }
      const members=formAdminSelectedEmployees.map(employee_id=>({batch_id:batch.id,employee_id,is_active:true,assigned_by:actor,updated_by:actor}));
      const {error:membersError}=await supabase.from("performance_form_assignment_batch_members").insert(members);
      if(membersError)throw membersError;
      setFormAdminSelectedEmployees([]);setFormAdminBatchName("");await loadPerformanceFormAdmin();showAppAlert("تم الحفظ",`تم إنشاء المجموعة وإسناد الاستمارة إلى ${members.length} موظفًا.`);
    }catch(e:any){showAppAlert("تعذر إنشاء المجموعة",errText(e));}finally{setBusy(false);}
  };
  const updateFormGroup=async(batch:any,patch:any)=>{
    if(!isPerformanceFormAdmin)return;setBusy(true);try{const actor=await getFormAdminActor();const {error}=await supabase.from("performance_form_assignment_batches").update({...patch,updated_by:actor}).eq("id",batch.id);if(error)throw error;await loadPerformanceFormAdmin();setFormAdminSelectedBatch(null);showAppAlert("تم التحديث","تم تحديث المجموعة.");}catch(e:any){showAppAlert("تعذر تحديث المجموعة",errText(e));}finally{setBusy(false);}
  };
  const saveFormUnitRule=async()=>{
    if(!isPerformanceFormAdmin||!formAdminSelectedUnit){showAppAlert("بيانات ناقصة","اختر القسم أو الإدارة.");return;}
    const scope=formAdminSelectedUnit.unit_type==="DEPARTMENT"?"DEPARTMENT":"ADMINISTRATION";
    setBusy(true);try{
      const actor=await getFormAdminActor();
      const existing=formAdminRules.find((r:any)=>r.org_unit_id===formAdminSelectedUnit.id);
      const payload={scope_type:scope,org_unit_id:formAdminSelectedUnit.id,form_type:formAdminFormType,is_active:true,assigned_by:actor,updated_by:actor};
      const result=existing?await supabase.from("performance_form_assignment_rules").update({form_type:formAdminFormType,updated_by:actor}).eq("id",existing.id):await supabase.from("performance_form_assignment_rules").insert(payload);
      if(result.error)throw result.error;await loadPerformanceFormAdmin();showAppAlert("تم الحفظ",`تم إسناد الاستمارة إلى ${formAdminSelectedUnit.unit_name}.`);
    }catch(e:any){showAppAlert("تعذر حفظ قاعدة التصنيف",errText(e));}finally{setBusy(false);}
  };
  const deactivateFormUnitRule=async(rule:any)=>{
    showAppAlert("تأكيد الإلغاء","سيتم إيقاف قاعدة التصنيف، وسيعود الموظفون إلى التصنيف الأعلى أولوية إن وجد.",[
      {text:"تراجع",style:"cancel"},{text:"إيقاف القاعدة",style:"destructive",onPress:async()=>{setBusy(true);try{const actor=await getFormAdminActor();const {error}=await supabase.from("performance_form_assignment_rules").update({is_active:false,updated_by:actor}).eq("id",rule.id);if(error)throw error;await loadPerformanceFormAdmin();}catch(e:any){showAppAlert("تعذر الإيقاف",errText(e));}finally{setBusy(false);}}}
    ]);
  };
  const loadPerformanceCycles = async () => {
    if(!systemAdmin) throw new Error("هذه الشاشة متاحة لمسؤول النظام فقط.");
    const {data,error}=await supabase.rpc("get_performance_cycles_admin");
    if(error) throw error;
    const rows=normalizePerformanceRows(data).map((c:any)=>({
      ...c,
      id:pick(c,["id","cycle_id"]),
      status:pick(c,["status","cycle_status"]),
      cycle_name:c.cycle_name,
      evaluation_type:c.evaluation_type
    }));
    setPerformanceCycles(rows);
    if(!selectedAdminCycleId && rows.length) setSelectedAdminCycleId(rows.find((c:any)=>c.status==="OPEN")?.id||rows[0].id);
    return rows;
  };
  const openPerformanceCyclesAdmin = async () => {
    if(!systemAdmin){showAppAlert("غير مصرح","إدارة الدورات متاحة لمسؤول النظام فقط.");return;}
    setBusy(true);
    try{
      const rows=await loadPerformanceCycles();
      const chosen=rows.find((c:any)=>c.status==="OPEN")||rows[0];
      if(chosen){setSelectedAdminCycleId(chosen.id);setCycleEditStart(formatDateOnly(chosen.start_date));setCycleEditEnd(formatDateOnly(chosen.end_date));}
      setScreen("performanceCyclesAdmin");
    }catch(e:any){showAppAlert("تعذر تحميل الدورات",errText(e));}
    finally{setBusy(false);}
  };
  const selectAdminCycle = (cycle:any) => {
    setSelectedAdminCycleId(cycle.id);
    setCycleEditStart(formatDateOnly(cycle.start_date));
    setCycleEditEnd(formatDateOnly(cycle.end_date));
  };
  const savePerformanceCycleDates = async () => {
    if(!systemAdmin || !selectedAdminCycleId) return;
    const start=dateInputToIso(cycleEditStart),end=dateInputToIso(cycleEditEnd,true);
    if(!start||!end){showAppAlert("صيغة التاريخ","اكتب التاريخ بصيغة يوم/شهر/سنة.");return;}
    if(new Date(end)<new Date(start)){showAppAlert("تاريخ غير صحيح","تاريخ النهاية يجب أن يكون بعد تاريخ البداية.");return;}
    showAppAlert("تأكيد تعديل الفترة","سيتم تعديل تاريخ بداية ونهاية الدورة المحددة فقط، دون إعادة توزيع التكليفات.",[
      {text:"تراجع",style:"cancel"},
      {text:"حفظ التواريخ",onPress:async()=>{
        setBusy(true);
        try{
          const {error}=await supabase.rpc("update_performance_cycle_admin",{
            p_cycle_id:selectedAdminCycleId,
            p_start_date:start.slice(0,10),
            p_end_date:end.slice(0,10),
            p_close:false
          });
          if(error) throw error;
          await loadPerformanceCycles();
          showAppAlert("تم التحديث","تم تعديل فترة الدورة. لم تتغير التكليفات.");
        }catch(e:any){showAppAlert("تعذر تعديل الدورة",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };
  const closePerformanceCycle = async (cycle:any) => {
    if(!systemAdmin || !cycle?.id) return;
    if(cycle.status==="CLOSED"){showAppAlert("الدورة مغلقة","هذه الدورة مغلقة بالفعل.");return;}
    showAppAlert("تأكيد إغلاق الدورة","سيتم إغلاق الدورة ومنع إرسال تقييمات جديدة فيها. لن تُحذف الدورة أو نتائجها، ولن تُعاد فتحها تلقائيًا.",[
      {text:"تراجع",style:"cancel"},
      {text:"إغلاق الدورة",style:"destructive",onPress:async()=>{
        setBusy(true);
        try{
          const {error}=await supabase.rpc("update_performance_cycle_admin",{
            p_cycle_id:cycle.id,
            p_start_date:String(cycle.start_date).slice(0,10),
            p_end_date:String(cycle.end_date).slice(0,10),
            p_close:true
          });
          if(error) throw error;
          await loadPerformanceCycles();
          showAppAlert("تم الإغلاق","تم إغلاق الدورة مع الاحتفاظ بجميع بياناتها.");
        }catch(e:any){showAppAlert("تعذر إغلاق الدورة",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };
  const loadPerformanceAdminReports = async (cycleId:string) => {
    if(!systemAdmin) throw new Error("هذه التقارير متاحة لمسؤول النظام فقط.");
    if(!cycleId) throw new Error("اختر دورة تقييم أولاً.");
    setBusy(true);
    try{
      const [summary,units,employees,evaluators]=await Promise.all([
        supabase.rpc("get_performance_cycle_admin_summary",{p_cycle_id:cycleId}),
        supabase.rpc("get_performance_cycle_admin_unit_report",{p_cycle_id:cycleId}),
        supabase.rpc("get_performance_cycle_admin_report",{p_cycle_id:cycleId}),
        supabase.rpc("get_performance_cycle_admin_evaluator_details",{p_cycle_id:cycleId})
      ]);
      for(const r of [summary,units,employees,evaluators]) if(r.error) throw r.error;
      setAdminCycleSummary(normalizePerformanceRows(summary.data)[0]||null);
      setAdminCycleUnits(normalizePerformanceRows(units.data));
      setAdminCycleEmployees(normalizePerformanceRows(employees.data));
      setAdminCycleEvaluators(normalizePerformanceRows(evaluators.data));
      setAdminReportTab("SUMMARY");
      setScreen("performanceReportsAdmin");
    }catch(e:any){showAppAlert("تعذر تحميل تقارير الدورة",errText(e));}
    finally{setBusy(false);}
  };
  const escapeExcelXml=(value:any)=>String(value??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&apos;");
  const exportPerformanceRows = async (rows:any[],columns:[string,string][],filename:string) => {
    if(!rows.length){showAppAlert("لا توجد بيانات","لا توجد بيانات لتصديرها في هذا التقرير.");return;}
    try{
      const cell=(value:any)=>{
        const normalized=value&&typeof value==="object"?JSON.stringify(value):value;
        const numeric=typeof normalized==="number"&&Number.isFinite(normalized);
        return `<Cell><Data ss:Type="${numeric?"Number":"String"}">${escapeExcelXml(normalized)}</Data></Cell>`;
      };
      const header=`<Row>${columns.map(([,label])=>cell(label)).join("")}</Row>`;
      const body=rows.map(row=>`<Row>${columns.map(([key])=>{
        const value=key.split(".").reduce((v:any,k:string)=>v?.[k],row);
        return cell(value);
      }).join("")}</Row>`).join("");
      const sheetName=String(filename||"Performance").replace(/[\\/?*\[\]:]/g,"_").slice(0,31)||"Performance";
      const workbook=`<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${escapeExcelXml(sheetName)}"><Table>${header}${body}</Table></Worksheet></Workbook>`;
      const path=(FileSystem.cacheDirectory||"")+`${filename}_${Date.now()}.xls`;
      await FileSystem.writeAsStringAsync(path,workbook,{encoding:FileSystem.EncodingType.UTF8});
      if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(path,{mimeType:"application/vnd.ms-excel",dialogTitle:"تصدير ملف Excel لتقييم الأداء"});
      else showAppAlert("تم إنشاء الملف",path);
    }catch(e:any){showAppAlert("تعذر تصدير التقرير",errText(e));}
  };
  const exportPerformanceCriteriaRows = async () => {
    const rows=adminCycleEmployees.flatMap((e:any)=>asArray(e.criteria_details).map((c:any)=>({
      employee_number:e.employee_number,
      employee_name:e.employee_name,
      administration_name:e.administration_name,
      department_name:e.department_name,
      target_form_type:e.target_form_type,
      criterion_name:c.criterion_name,
      weight:c.weight,
      self_score:c.self_score,
      manager_score:c.manager_score,
      peer_score:c.peer_score,
      subordinate_score:c.subordinate_score,
      criterion_average:c.criterion_average,
      total_score:e.total_score,
      percentage:e.percentage
    })));
    await exportPerformanceRows(rows,[
      ["employee_number","الرقم الوظيفي"],["employee_name","اسم الموظف"],
      ["administration_name","الإدارة"],["department_name","القسم"],
      ["target_form_type","نوع الاستمارة"],["criterion_name","المعيار"],
      ["weight","الوزن"],["self_score","ذاتي"],["manager_score","المدير"],
      ["peer_score","الزملاء"],["subordinate_score","المرؤوسون"],
      ["criterion_average","متوسط المعيار"],["total_score","النتيجة الإجمالية"],
      ["percentage","النسبة المئوية"]
    ],"performance_criteria_details");
  };
  const exportPerformanceEvaluatorRows = async () => {
    const rows=adminCycleEvaluators.flatMap((e:any)=>asArray(e.evaluators_details?.evaluators).map((v:any)=>({
      target_employee_number:e.employee_number,
      target_employee_name:e.employee_name,
      evaluator_employee_number:v.employee_number,
      evaluator_employee_name:v.employee_name,
      evaluator_role:v.role,
      assignment_status:v.status,
      assigned_at:v.assigned_at,
      submitted_at:v.submitted_at,
      total_score:e.total_score
    })));
    await exportPerformanceRows(rows,[
      ["target_employee_number","رقم الموظف المستهدف"],["target_employee_name","الموظف المستهدف"],
      ["evaluator_employee_number","رقم المقيّم"],["evaluator_employee_name","اسم المقيّم"],
      ["evaluator_role","دور المقيّم"],["assignment_status","حالة الإرسال"],
      ["assigned_at","تاريخ الإسناد"],["submitted_at","تاريخ الإرسال"],
      ["total_score","النتيجة الإجمالية"]
    ],"performance_evaluator_rows");
  };
  const openPerformanceTask=(task:any)=>{setSelectedPerformanceTask(task);setPerformanceAnswers({});setScreen("performanceTask");};
  const submitPerformanceTask=async()=>{
    if(!selectedPerformanceTask){return;}
    const criteria=performanceCriteria(selectedPerformanceTask);
    if(!criteria.length){showAppAlert("تعذر فتح التقييم","لا توجد معايير تقييم مرتبطة بهذه المهمة.");return;}
    const missing=criteria.filter((c:any)=>performanceAnswers[String(pick(c,["criterion_id","id","criterionId"],""))]===undefined);
    if(missing.length){showAppAlert("التقييم غير مكتمل",`يرجى الإجابة عن جميع المعايير. المتبقي: ${missing.length}`);return;}
    const assignmentId=String(pick(selectedPerformanceTask,["assignment_id","evaluator_assignment_id","id"],""));
    if(!assignmentId){showAppAlert("تعذر الإرسال","لم يتم العثور على رقم تكليف التقييم.");return;}
    const payload=criteria.map((c:any)=>({criterion_id:pick(c,["criterion_id","id","criterionId"],null),score:performanceAnswers[String(pick(c,["criterion_id","id","criterionId"],""))]}));
    setBusy(true);
    try{
      const {error}=await supabase.rpc("submit_performance_evaluation",{p_assignment_id:assignmentId,p_answers:payload});
      if(error) throw error;
      showAppAlert("تم إرسال التقييم","تم حفظ تقييمك بنجاح.");
      const [tasksReload,statusReload,resultsReload,detailsReload]=await Promise.all([
        supabase.rpc("get_my_performance_tasks"),
        supabase.rpc("get_my_performance_cycle_status"),
        supabase.rpc("get_my_performance_results"),
        supabase.rpc("get_my_performance_result_details")
      ]);
      for(const r of [tasksReload,statusReload,resultsReload,detailsReload]) if(r.error) throw r.error;
      setPerformanceTasks(normalizePerformanceRows(tasksReload.data));
      setPerformanceCycleStatus(normalizePerformanceRows(statusReload.data)[0]||null);
      setPerformanceResults(normalizePerformanceRows(resultsReload.data));
      setPerformanceResultDetails(normalizePerformanceRows(detailsReload.data));
      setSelectedPerformanceTask(null);setPerformanceAnswers({});setScreen("performanceHub");
    }catch(e:any){showAppAlert("تعذر إرسال التقييم",errText(e));}
    finally{setBusy(false);}
  };
  const createPerformanceCycle=async()=>{
    if(!systemAdmin){showAppAlert("غير مصرح","إنشاء دورات التقييم متاح لمسؤول النظام فقط.");return;}
    if(!performanceCycleName.trim()||!performanceStartDate.trim()||!performanceEndDate.trim()){showAppAlert("بيانات ناقصة","أدخل اسم الدورة وتاريخ البداية والنهاية.");return;}
    const start=dateInputToIso(performanceStartDate),end=dateInputToIso(performanceEndDate,true);
    if(!start||!end){showAppAlert("صيغة التاريخ","اكتب التاريخ بصيغة يوم/شهر/سنة، مثال 01/01/2027.");return;}
    if(new Date(end)<new Date(start)){showAppAlert("تاريخ غير صحيح","تاريخ النهاية يجب أن يكون بعد تاريخ البداية.");return;}
    showAppAlert("تأكيد إنشاء الدورة","سيتم إنشاء دورة وتوزيع مهام التقييم فورًا على الموظفين وفق البيانات الحالية. هل تريد المتابعة؟",[
      {text:"إلغاء",style:"cancel"},
      {text:"إنشاء الدورة",onPress:async()=>{
        setBusy(true);
        try{
          const {error}=await supabase.rpc("create_performance_cycle",{p_cycle_name:performanceCycleName.trim(),p_evaluation_type:performanceType,p_start_date:start.slice(0,10),p_end_date:end.slice(0,10)});
          if(error) throw error;
          showAppAlert("تم إنشاء الدورة","تم إنشاء دورة التقييم وتوزيع المهام.");
          setPerformanceCycleName("");setPerformanceStartDate("");setPerformanceEndDate("");
          const [t,r]=await Promise.all([supabase.rpc("get_my_performance_tasks"),supabase.rpc("get_my_performance_results")]);
          if(!t.error)setPerformanceTasks(normalizePerformanceRows(t.data));if(!r.error)setPerformanceResults(normalizePerformanceRows(r.data));
const refreshedCycles=await loadPerformanceCycles();
          const activeCycle=refreshedCycles.find((c:any)=>c.status==="OPEN");
          if(activeCycle) setSelectedAdminCycleId(activeCycle.id);
        }catch(e:any){showAppAlert("تعذر إنشاء الدورة",errText(e));}
        finally{setBusy(false);}
      }}
    ]);
  };
  const reset = () => {setScreen("dashboard");setSelectedSurvey(null);setAnswers({});setReason("");setResult(null);};
  const logout = async () => {await supabase.auth.signOut();setEmployee(null);setEmployeeNo("");setPassword("");setCatalog([]);setSelectedSurvey(null);setAdminRows([]);setRoleCodes([]);setPermissions({});setSystemAdmin(false);setOrgStructureAdmin(false);setOrgUnits([]);setOrgEmployees([]);setOrgPositions([]);setOrgDirectManagers([]);setEmployeesRows([]);setSelectedEmployeeRecord(null);setScreen("login");};

  return <SafeAreaView style={s.safe}><StatusBar barStyle="dark-content"/>
    {screen==="login" && <ScrollView contentContainerStyle={[s.container,{justifyContent:"center",flexGrow:1,paddingHorizontal:18}]}>
      <View style={s.card}>
        <Field label="اسم المستخدم" value={employeeNo} onChangeText={setEmployeeNo} keyboardType="numeric" placeholder="اسم المستخدم"/>
        <Field label="كلمة المرور" value={password} onChangeText={setPassword} secureTextEntry placeholder="كلمة المرور"/>
        <Btn title={busy?"جاري التحقق...":"دخول"} disabled={busy} onPress={login}/>
      </View>
    </ScrollView>}

    {screen==="dashboard" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.homeTopBar}>
        <Text style={s.homeTopTitle}>الرئيسية</Text>
      </View>
      <View style={s.homeHeader}>
        <Text style={s.homeGreeting}>{new Date().getHours()<12?"صباح الخير":"مساء الخير"}</Text>
        <Text style={s.homeUserName}>{employee?.employee_name||"—"}</Text>
      </View>

      <View style={s.homeList}>
        {canSeeEmployeeRequestsHub && <MainSectionCard icon="clipboard-outline" title="طلبات الموظفين" badge={employeeRequests.manager.length+employeeRequests.services.length+employeeRequests.review.length} text="متابعة واعتماد طلبات العهد، التصاريح، الشكاوى، التظلمات، والمقترحات." onPress={async()=>{
          setRequestHubTab("ALL");setRequestHubStatus("ALL");setScreen("employeeRequestsHub");await loadRequestHub();await loadEmployeeRequests();
        }}/>}
        {(systemAdmin||permissions.SURVEYS_VIEW||permissions.SURVEYS_MANAGE)&&<MainSectionCard icon="stats-chart-outline" title="الاستبيانات" badge={pendingCounts.surveys} text="المشاركة في الاستبيانات ومتابعة فترات الفتح والإغلاق." onPress={async()=>{setBusy(true);try{const list=await loadCatalog();await loadSurveyParticipation(list,employee?.employee_number);setSurveyTab("mine");setScreen("surveyHub");if(employee?.is_survey_admin) await loadAdmin(adminSurveyId,employee?.employee_number);}catch(e:any){showAppAlert("تعذر تحميل الاستبيانات",errText(e));}finally{setBusy(false);}}}/>}
        <MainSectionCard icon="ribbon-outline" title="تقييمات الأداء" badge={performanceTasks.length} text="التقييم السنوي، الموظف المثالي، الجندي المجهول، وتقييم العمال والموظف الجديد." onPress={openPerformance}/>
        {(systemAdmin||["GRIEVANCES_VIEW","GRIEVANCES_CREATE","GRIEVANCES_MANAGE","GRIEVANCES_INVESTIGATE","GRIEVANCES_DECIDE"].some(k=>permissions[k]))&&<MainSectionCard icon="alert-circle-outline" title="الشكاوى والتظلمات" badge={pendingCounts.grievances} text="تقديم ومتابعة الشكاوى والتظلمات." onPress={()=>openModule("grievances")}/>}
        {(systemAdmin||["IDEAS_VIEW","IDEAS_CREATE","IDEAS_REVIEW","IDEAS_IMPLEMENT"].some(k=>permissions[k]))&&<MainSectionCard icon="bulb-outline" title="المقترحات" badge={pendingCounts.suggestions} text="تقديم المقترحات ومتابعة التقييم والتنفيذ." onPress={()=>openModule("suggestions")}/>}
        {(systemAdmin||["SERVICES_VIEW","SERVICES_CREATE","SERVICES_MANAGE"].some(k=>permissions[k]))&&<MainSectionCard icon="briefcase-outline" title="الخدمات الإدارية" badge={pendingCounts.services} text="طلبات التصاريح والخدمات ومسار الاعتماد." onPress={()=>openModule("services")}/>}
        {(systemAdmin||["ASSETS_VIEW","ASSETS_CREATE","ASSETS_UPDATE","ASSETS_ASSIGN","ASSETS_MAINTAIN","ASSETS_MOVE","ASSETS_DISPOSE"].some(k=>permissions[k]))&&<MainSectionCard icon="cube-outline" title="العهد والأصول" badge={pendingCounts.assets} text="العهد والأصول والإجراءات المرتبطة بها." onPress={()=>openModule("assets")}/>}
      </View>

      {(systemAdmin||permissions.EMPLOYEES_VIEW||permissions.REPORTS_VIEW)&&<View style={s.homeList}>
        {(systemAdmin||permissions.EMPLOYEES_VIEW)&&<MainSectionCard icon="people-outline" title="إدارة الموظفين" text="عرض وبحث وتحديث بيانات الموظفين." onPress={openEmployeeManagement}/>}
        {(systemAdmin||permissions.REPORTS_VIEW)&&<MainSectionCard icon="analytics-outline" title="التقارير والمؤشرات" text="متابعة المؤشرات والتقارير الإحصائية." onPress={()=>openModule("reports")}/>}
        {systemAdmin&&<MainSectionCard icon="git-network-outline" title="مسارات الموافقات" text="إعداد المدير المباشر ومسؤولي المراحل حسب الفرع." onPress={openWorkflowManagement}/>}
        {orgStructureAdmin&&<MainSectionCard icon="business-outline" title="الهيكل التنظيمي" text="إدارة الإدارات والأقسام، تعيين المديرين ورؤساء الأقسام، وربط الموظفين بوحداتهم." onPress={openOrgStructure}/>}
      </View>}
      <View style={s.homeList}>
        <MainSectionCard icon="log-out-outline" title="تسجيل الخروج" text="إنهاء الجلسة الحالية والعودة لشاشة الدخول." onPress={logout}/>
      </View>
    </ScrollView>}

    {screen==="surveyHub" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("dashboard")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>الاستبيانات</Text><View style={{width:42}} /></View>
      <View style={s.welcomeMini}><Text style={s.welcomeMiniTitle}>{employee?.employee_name}</Text><Text style={s.welcomeMiniSub}>الرقم الوظيفي: {employee?.employee_number}</Text></View>
      <View style={s.card}><Text style={s.title}>الاستبيانات</Text>{(systemAdmin||employee?.is_survey_admin||permissions.SURVEYS_MANAGE)&&<View style={s.roleTabs}><Pressable onPress={()=>{setSurveyTab("manage");setScreen("admin");}} style={[s.roleTab,{borderBottomColor:C.primary}]}><Text style={[s.roleTabText,s.roleTabTextActive]}>إدارة ومراجعة الاستبيانات</Text></Pressable></View>}{surveyTab==="mine"&&<>
        {catalog.filter(x=>x.is_active).map((sv,index)=>{
          const participated=surveyParticipation[sv.id]===true;
          const open=dateOpen(sv.period);
          const days=surveyDaysLeft(sv.period);
          return <Pressable key={sv.id} style={[s.surveyCard,{backgroundColor:participated?"#E7E8EA":(open?"#DDF3E4":"#EDEDED"),borderWidth:1,borderColor:participated?"#D1D4D8":(open?"#9ACDA9":"#D9DDE2"),minHeight:112,justifyContent:"center"}]} onPress={()=>{if(participated){showAppAlert("مشاركة سابقة","لقد شاركت معنا سابقاً.");return;}chooseSurvey(sv);}}>
            <Text style={s.surveyTitle}>{index+1} - {sv.survey_name}</Text>
            <Text style={[s.sub,{marginBottom:5}]}>{sv.description||`${sv.questions?.length||0} سؤالاً`}</Text>
            <Text style={[s.status,{fontWeight:"900",color:participated?"#666":(open?"#176B39":"#68727D")}]}>{participated?"شكراً على مشاركتك":(open?(days===null?"الاستبيان مفتوح للمشاركة":`سينتهي الاستبيان بعد ${days} ${days===1?"يوم":days===2?"يومين":"أيام"}`):"الاستبيان غير متاح حالياً")}</Text>
          </Pressable>;
        })}
        </>}
        {surveyTab==="manage"&&<View style={s.managerHint}><Text style={s.title}>إدارة ومراجعة الاستبيانات</Text><Text style={s.sub}>أنشئ الفترات، راجع المشاركات، واعرض المؤشرات والتصدير.</Text><Btn title="فتح لوحة الإدارة" onPress={()=>{setScreen("admin");loadAdmin(adminSurveyId,employee?.employee_number);}}/></View>}
        <Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/>
        <Btn title="تسجيل الخروج" secondary onPress={logout}/>
      </View>
    </ScrollView>}

    {screen==="performanceHub" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("dashboard")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>تقييمات الأداء</Text><View style={{width:42}}/></View>
      <View style={s.welcomeMini}><Text style={s.welcomeMiniTitle}>{employee?.employee_name||"—"}</Text><Text style={s.welcomeMiniSub}>الرقم الوظيفي: {employee?.employee_number||"—"}</Text></View>
      {systemAdmin&&<View style={s.card}><Text style={s.title}>إدارة تقييم الأداء</Text><Text style={s.sub}>إدارة دورات التقييم ومراجعة نتائج الموظفين والإدارات والأقسام وتفاصيل المقيمين.</Text><Btn title="إدارة دورات التقييم" onPress={openPerformanceCyclesAdmin}/><Btn title="تقارير ونتائج التقييم" secondary disabled={!selectedAdminCycleId} onPress={()=>loadPerformanceAdminReports(selectedAdminCycleId)}/></View>}
      {isPerformanceFormAdmin&&<View style={s.card}><Text style={s.title}>إدارة تصنيف استمارات الأداء</Text><Text style={s.sub}>لوحة خاصة بحساب 100766 لإسناد الاستمارات للأفراد والمجموعات والأقسام والإدارات ومراجعة سجل التغييرات.</Text><Btn title="فتح لوحة إدارة التصنيفات" onPress={openPerformanceFormAdmin}/></View>}
      <View style={s.card}><Text style={s.title}>حالة تقييمك في الدورة الحالية</Text>
        {performanceCycleStatus?<>
          <Text style={s.sub}>{String(pick(performanceCycleStatus,["cycle_name"],"دورة التقييم"))} — {formatDateOnly(performanceCycleStatus.start_date)} إلى {formatDateOnly(performanceCycleStatus.end_date)}</Text>
          <Text style={s.status}>نوع الدورة: {performanceTypeLabels[performanceCycleStatus.evaluation_type]||performanceCycleStatus.evaluation_type||"—"}</Text>
          {!performanceCycleStatus.target_form_type?<Text style={[s.status,{color:C.orange,fontWeight:"900"}]}>لم يتم تفعيل تقييمك في هذه الدورة بعد.</Text>:null}
          {Object.entries(performanceCycleStatus.role_status||{}).map(([role,value]:any)=><View key={role} style={s.rowBetween}><Text style={s.status}>{performanceRoleLabels[role]||role}</Text><Text style={[s.status,{fontWeight:"900",color:value?.status==="COMPLETED"?C.success:C.primary}]}>{value?.status==="COMPLETED"?"تم":value?.status==="NOT_REQUIRED"?"غير مطلوب":value?.submitted>0?"قيد التنفيذ":"لم يكتمل"} ({value?.submitted||0}/{value?.total||0})</Text></View>)}
          <Text style={[s.status,{fontWeight:"900",color:performanceCycleStatus.result_ready?C.success:C.muted}]}>{performanceCycleStatus.result_ready?"النتيجة النهائية جاهزة":"النتيجة النهائية لم تكتمل بعد"}</Text>
        </>:<Text style={s.empty}>لا توجد دورة تقييم مفتوحة حاليًا.</Text>}
      </View>
      <View style={s.card}><Text style={s.title}>مهام التقييم المسندة إليك</Text><Text style={s.sub}>اختر دور التقييم لعرض المهام التابعة له.</Text>
        <View style={s.chips}>{performanceTaskRoleOptions.map(([role,label])=>{
          const count=performanceTasks.filter((t:any)=>String(pick(t,["evaluator_role","role"],""))===role&&!String(pick(t,["status","assignment_status"],"")).toUpperCase().includes("SUBMITTED")).length;
          return <Pressable key={role} onPress={()=>setSelectedPerformanceTaskRole(role)} style={[s.chip,selectedPerformanceTaskRole===role&&s.chipActive]}><Text style={[s.chipText,selectedPerformanceTaskRole===role&&s.white]}>{label} ({count})</Text></Pressable>;
        })}</View>
        {performanceTasks.filter((t:any)=>String(pick(t,["evaluator_role","role"],""))===selectedPerformanceTaskRole&&!String(pick(t,["status","assignment_status"],"")).toUpperCase().includes("SUBMITTED")).map((task:any,index:number)=>{
          const type=String(pick(task,["evaluation_type","cycle_type","type"],""));
          return <Pressable key={String(pick(task,["assignment_id","id"],index))} style={s.surveyCard} onPress={()=>openPerformanceTask(task)}>
            <Text style={s.surveyTitle}>{String(pick(task,["target_employee_name","employee_name"],"موظف"))}</Text>
            <Text style={s.status}>الدورة: {performanceTypeLabels[type]||String(pick(task,["cycle_name","evaluation_name"],"تقييم أداء"))}</Text>
            <Text style={[s.status,{color:C.primary,fontWeight:"900",marginTop:8}]}>فتح نموذج التقييم ←</Text>
          </Pressable>;
        })}
        {!performanceTasks.some((t:any)=>String(pick(t,["evaluator_role","role"],""))===selectedPerformanceTaskRole&&!String(pick(t,["status","assignment_status"],"")).toUpperCase().includes("SUBMITTED"))&&<Text style={s.empty}>لا توجد مهام غير منجزة ضمن هذا الخيار حاليًا.</Text>}
      </View>
      <View style={s.card}><Text style={s.title}>نتائج تقييماتي</Text><Text style={s.sub}>تعرض النتائج الخاصة بك فقط، وفق ضوابط السرية والحد الأدنى للمشاركات.</Text>
        <Btn title="عرض النتائج المتاحة" secondary onPress={async()=>{setBusy(true);try{const {data,error}=await supabase.rpc("get_my_performance_results");if(error)throw error;setPerformanceResults(normalizePerformanceRows(data));setScreen("performanceResults");}catch(e:any){showAppAlert("تعذر تحميل النتائج",errText(e));}finally{setBusy(false);}}}/>
      </View>
      {systemAdmin&&<View style={s.card}><Text style={s.title}>إنشاء دورة تقييم جديدة</Text><Text style={s.sub}>هذه العملية تنشئ الدورة وتوزع المهام فورًا. لا تنشئ دورة تجريبية على الموظفين دون التأكد من البيانات والفترة.</Text>
        <Field label="اسم الدورة" value={performanceCycleName} onChangeText={setPerformanceCycleName} placeholder="مثال: تقييم الأداء السنوي 2027"/>
        <Text style={s.label}>نوع التقييم</Text><View style={s.chips}>{([["ANNUAL","التقييم السنوي"],["IDEAL_EMPLOYEE","الموظف المثالي"],["UNKNOWN_SOLDIER","الجندي المجهول"],["WORKERS_NEW_EMPLOYEE","العمال والموظف الجديد"]] as any[]).map(([v,l])=><Pressable key={v} onPress={()=>setPerformanceType(v)} style={[s.chip,performanceType===v&&s.chipActive]}><Text style={[s.chipText,performanceType===v&&s.white]}>{l}</Text></Pressable>)}</View>
        <DatePickerField label="تاريخ البداية" value={performanceStartDate} onChange={setPerformanceStartDate}/>
        <DatePickerField label="تاريخ النهاية" value={performanceEndDate} onChange={setPerformanceEndDate}/>
        <Btn title={busy?"جاري الإنشاء...":"إنشاء دورة التقييم"} disabled={busy} onPress={createPerformanceCycle}/>
      </View>}
      <Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/>
    </ScrollView>}

    {screen==="performanceCyclesAdmin" && systemAdmin && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]} keyboardShouldPersistTaps="handled">
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("performanceHub")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>إدارة دورات التقييم</Text><Pressable onPress={async()=>{setBusy(true);try{await loadPerformanceCycles();}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}} style={s.backCircle}><Ionicons name="refresh" size={22} color={C.primary}/></Pressable></View>
      <View style={s.card}><Text style={s.title}>الدورات المسجلة</Text><Text style={s.sub}>الدورة المفتوحة هي الدورة النشطة للمهام. إغلاق الدورة يمنع إرسال تقييمات جديدة ولا يحذف نتائجها.</Text>
        {performanceCycles.map((cycle:any)=><Pressable key={cycle.id} onPress={()=>selectAdminCycle(cycle)} style={[s.responseCard,selectedAdminCycleId===cycle.id&&{borderColor:C.primary,borderWidth:2}]}>
          <View style={s.rowBetween}><Text style={s.responseTitle}>{cycle.cycle_name}</Text><Text style={[s.status,{fontWeight:"900",color:cycle.status==="OPEN"?C.success:cycle.status==="CLOSED"?C.muted:C.orange}]}>{cycle.status==="OPEN"?"مفتوحة":cycle.status==="CLOSED"?"مغلقة":"مسودة"}</Text></View>
          <Text style={s.status}>{performanceTypeLabels[cycle.evaluation_type]||cycle.evaluation_type}</Text>
          <Text style={s.status}>الفترة: {formatDateOnly(cycle.start_date)} إلى {formatDateOnly(cycle.end_date)}</Text>
          <Text style={[s.smallMuted,{marginTop:4}]}>{selectedAdminCycleId===cycle.id?"الدورة المحددة":"اضغط لاختيار هذه الدورة"}</Text>
        </Pressable>)}
        {!performanceCycles.length&&<Text style={s.empty}>لا توجد دورات مسجلة.</Text>}
      </View>
      {selectedAdminCycleId&&(()=>{const chosen=performanceCycles.find((c:any)=>c.id===selectedAdminCycleId);return chosen?<View style={s.card}>
        <Text style={s.title}>إدارة الدورة المحددة: {chosen.cycle_name}</Text>
        <DatePickerField label="تاريخ البداية" value={cycleEditStart} onChange={setCycleEditStart}/>
        <DatePickerField label="تاريخ النهاية" value={cycleEditEnd} onChange={setCycleEditEnd}/>
        <Btn title="حفظ تعديل فترة الدورة" disabled={busy} onPress={savePerformanceCycleDates}/>
        <Btn title="فتح تقارير هذه الدورة" secondary disabled={busy} onPress={()=>loadPerformanceAdminReports(chosen.id)}/>
        {chosen.status==="OPEN"&&<Btn title="إغلاق الدورة" secondary disabled={busy} onPress={()=>closePerformanceCycle(chosen)}/>}
        {chosen.status==="CLOSED"&&<Text style={[s.status,{color:C.muted}]}>هذه الدورة مغلقة. لا يتم حذفها أو إعادة فتحها من هذه الشاشة.</Text>}
      </View>:null;})()}
      <View style={s.card}><Text style={s.title}>إنشاء دورة جديدة</Text><Text style={s.sub}>إنشاء الدورة الجديدة يغلق الدورة المفتوحة السابقة تلقائيًا وفق دالة قاعدة البيانات، مع الاحتفاظ بتاريخها وتقييماتها.</Text>
        <Field label="اسم الدورة" value={performanceCycleName} onChangeText={setPerformanceCycleName} placeholder="مثال: تقييم الأداء السنوي 2028"/>
        <Text style={s.label}>نوع التقييم</Text><View style={s.chips}>{([["ANNUAL","التقييم السنوي"],["IDEAL_EMPLOYEE","الموظف المثالي"],["UNKNOWN_SOLDIER","الجندي المجهول"],["WORKERS_NEW_EMPLOYEE","العمال والموظف الجديد"]] as any[]).map(([v,l])=><Pressable key={v} onPress={()=>setPerformanceType(v)} style={[s.chip,performanceType===v&&s.chipActive]}><Text style={[s.chipText,performanceType===v&&s.white]}>{l}</Text></Pressable>)}</View>
        <DatePickerField label="تاريخ البداية" value={performanceStartDate} onChange={setPerformanceStartDate}/>
        <DatePickerField label="تاريخ النهاية" value={performanceEndDate} onChange={setPerformanceEndDate}/>
        <Btn title={busy?"جاري الإنشاء...":"إنشاء دورة جديدة" } disabled={busy} onPress={createPerformanceCycle}/>
      </View>
      <Btn title="العودة إلى تقييمات الأداء" secondary onPress={()=>setScreen("performanceHub")}/>
    </ScrollView>}

    {screen==="performanceReportsAdmin" && systemAdmin && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]} keyboardShouldPersistTaps="handled">
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("performanceHub")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>تقارير تقييم الأداء</Text><Pressable onPress={()=>loadPerformanceAdminReports(selectedAdminCycleId)} style={s.backCircle}><Ionicons name="refresh" size={22} color={C.primary}/></Pressable></View>
      <View style={s.card}><Text style={s.title}>الدورة المحددة</Text>
        {performanceCycles.map((c:any)=><Pressable key={c.id} onPress={()=>{setSelectedAdminCycleId(c.id);loadPerformanceAdminReports(c.id);}} style={[s.chip,selectedAdminCycleId===c.id&&s.chipActive]}><Text style={[s.chipText,selectedAdminCycleId===c.id&&s.white]}>{c.cycle_name} — {c.status==="OPEN"?"مفتوحة":"مغلقة"}</Text></Pressable>)}
      </View>
      <View style={s.card}><View style={{flexDirection:"row-reverse",flexWrap:"wrap",gap:7}}>{([["SUMMARY","ملخص الدورة"],["UNITS","الإدارات والأقسام"],["EMPLOYEES","النتائج حسب الدور"],["EVALUATORS","المقيّمون"]] as any[]).map(([v,l])=><Pressable key={v} onPress={()=>setAdminReportTab(v)} style={[s.chip,adminReportTab===v&&s.chipActive]}><Text style={[s.chipText,adminReportTab===v&&s.white]}>{l}</Text></Pressable>)}</View></View>
      {adminReportTab==="SUMMARY"&&<View style={s.card}>
        <Text style={s.title}>ملخص الدورة</Text>
        {adminCycleSummary?<>
          <Text style={s.sub}>{adminCycleSummary.cycle_name} — {performanceTypeLabels[adminCycleSummary.evaluation_type]||adminCycleSummary.evaluation_type}</Text>
          <Text style={s.status}>الفترة: {formatDateOnly(adminCycleSummary.start_date)} إلى {formatDateOnly(adminCycleSummary.end_date)}</Text>
          <Text style={s.status}>حالة الدورة: {adminCycleSummary.cycle_status==="OPEN"?"مفتوحة":"مغلقة"}</Text>
          <View style={s.rowBetween}><Text style={s.status}>إجمالي التقييمات</Text><Text style={s.responseTitle}>{adminCycleSummary.total_employees??adminCycleSummary.total_evaluations??0}</Text></View>
          <View style={s.rowBetween}><Text style={s.status}>التقييمات المكتملة</Text><Text style={[s.responseTitle,{color:C.success}]}>{adminCycleSummary.completed_evaluations??0}</Text></View>
          <View style={s.rowBetween}><Text style={s.status}>التقييمات غير المكتملة</Text><Text style={[s.responseTitle,{color:C.primary}]}>{adminCycleSummary.incomplete_evaluations??0}</Text></View>
          <View style={s.rowBetween}><Text style={s.status}>نسبة الإنجاز</Text><Text style={s.responseTitle}>{Number(adminCycleSummary.completion_percentage||0).toFixed(2)}%</Text></View>
          <View style={s.rowBetween}><Text style={s.status}>متوسط الدرجات</Text><Text style={s.responseTitle}>{adminCycleSummary.average_score==null?"—":Number(adminCycleSummary.average_score).toFixed(2)+" / 5"}</Text></View>
          <View style={s.rowBetween}><Text style={s.status}>المتوسط المئوي</Text><Text style={s.responseTitle}>{adminCycleSummary.average_percentage==null?"—":Number(adminCycleSummary.average_percentage).toFixed(2)+"%"}</Text></View>
          <Btn title="تصدير ملخص الدورة إلى Excel" secondary onPress={()=>exportPerformanceRows([adminCycleSummary],[["cycle_name","اسم الدورة"],["evaluation_type","نوع التقييم"],["start_date","البداية"],["end_date","النهاية"],["cycle_status","الحالة"],["total_employees","إجمالي الموظفين/التقييمات"],["completed_evaluations","المكتمل"],["incomplete_evaluations","غير المكتمل"],["completion_percentage","نسبة الإنجاز"],["average_score","متوسط الدرجات"],["average_percentage","متوسط النسبة"]],"performance_cycle_summary")}/>
        </>:<Text style={s.empty}>اختر دورة ثم حدّث التقارير.</Text>}
      </View>}
      {adminReportTab==="UNITS"&&<View style={s.card}><Text style={s.title}>تقرير الإدارات والأقسام</Text>{adminCycleUnits.map((r:any,i:number)=><View key={`${r.grouping_level}-${r.department_id||r.administration_id}-${i}`} style={s.responseCard}>
        <Text style={s.responseTitle}>{r.grouping_level==="ADMINISTRATION"?"الإدارة: "+r.administration_name:"القسم: "+r.department_name}</Text>
        <Text style={s.status}>إجمالي التقييمات: {r.total_evaluations} — مكتملة: {r.completed_evaluations} — غير مكتملة: {r.incomplete_evaluations}</Text>
        <Text style={s.status}>الإنجاز: {Number(r.completion_percentage||0).toFixed(2)}% — المتوسط: {r.average_score==null?"—":Number(r.average_score).toFixed(2)+"/5"}</Text>
      </View>)}<Btn title="تصدير تقرير الإدارات والأقسام إلى Excel" secondary onPress={()=>exportPerformanceRows(adminCycleUnits,[["grouping_level","المستوى"],["administration_name","الإدارة"],["department_name","القسم"],["total_evaluations","إجمالي التقييمات"],["completed_evaluations","المكتملة"],["incomplete_evaluations","غير المكتملة"],["completion_percentage","نسبة الإنجاز"],["average_score","متوسط الدرجة"],["average_percentage","المتوسط المئوي"]],"performance_units_report")}/>{!adminCycleUnits.length&&<Text style={s.empty}>لا توجد بيانات لهذه الدورة.</Text>}</View>}
      {adminReportTab==="EMPLOYEES"&&<View style={s.card}><Text style={s.title}>نتائج التقييم حسب دور المقيّم</Text><View style={s.chips}>{performanceAdminRoleOptions.map(([role,label])=><Pressable key={role} onPress={()=>setAdminResultRole(role)} style={[s.chip,adminResultRole===role&&s.chipActive]}><Text style={[s.chipText,adminResultRole===role&&s.white]}>{label}</Text></Pressable>)}</View>
        {adminCycleEmployees.filter((r:any)=>performanceAdminRoleScore(r,adminResultRole)!==null).map((r:any)=><View key={r.evaluation_id} style={s.responseCard}>
          <Text style={s.responseTitle}>{r.employee_name} — {r.employee_number}</Text>
          <Text style={s.status}>{r.administration_name||"دون إدارة"} / {r.department_name||"دون قسم"}</Text>
          <Text style={s.status}>{performanceAdminRoleOptions.find((x:any)=>x[0]===adminResultRole)?.[1]}</Text>
          {asArray(r.criteria_details).filter((c:any)=>c[performanceRoleField[adminResultRole]]!==null&&c[performanceRoleField[adminResultRole]]!==undefined).map((c:any,i:number)=><View key={c.criterion_id||i} style={{paddingVertical:5,borderTopWidth:1,borderColor:C.border}}>
            <Text style={s.status}>{c.criterion_name} — الدرجة: {Number(c[performanceRoleField[adminResultRole]]).toFixed(2)} / 5</Text>
            <Text style={s.smallMuted}>الوزن: {c.weight??c.criterion_weight??1}</Text>
          </View>)}
          <Text style={[s.status,{fontWeight:"900"}]}>الإجمالي: {performanceAdminRoleScore(r,adminResultRole)!.toFixed(2)} / 5</Text>
          <Text style={s.status}>النسبة: {(performanceAdminRoleScore(r,adminResultRole)!/5*100).toFixed(2)}%</Text>
        </View>)}
        <Btn title="تصدير نتائج هذا الدور إلى Excel" secondary onPress={()=>{
          const rows=adminCycleEmployees.flatMap((r:any)=>{
            const score=performanceAdminRoleScore(r,adminResultRole);
            if(score===null)return [];
            return asArray(r.criteria_details).filter((c:any)=>c[performanceRoleField[adminResultRole]]!==null&&c[performanceRoleField[adminResultRole]]!==undefined).map((c:any)=>({employee_number:r.employee_number,employee_name:r.employee_name,administration_name:r.administration_name,department_name:r.department_name,role:performanceRoleLabels[adminResultRole],criterion_name:c.criterion_name,weight:c.weight??c.criterion_weight??1,criterion_score:c[performanceRoleField[adminResultRole]],total_score:score,percentage:score/5*100}));
          });
          return exportPerformanceRows(rows,[["employee_number","الرقم الوظيفي"],["employee_name","اسم الموظف"],["administration_name","الإدارة"],["department_name","القسم"],["role","دور التقييم"],["criterion_name","البند"],["weight","الوزن"],["criterion_score","الدرجة"],["total_score","الإجمالي من 5"],["percentage","النسبة %"]],`performance_${adminResultRole.toLowerCase()}_results`);
        }}/>
        <Btn title="تصدير كل نتائج الموظفين إلى Excel" secondary onPress={()=>exportPerformanceRows(adminCycleEmployees,[["employee_number","الرقم الوظيفي"],["employee_name","اسم الموظف"],["administration_name","الإدارة"],["department_name","القسم"],["total_score","النتيجة النهائية"],["percentage","النسبة النهائية"],["role_scores","درجات الأدوار"],["criteria_details","تفاصيل المعايير"]],"performance_all_employee_results")}/>
        {!adminCycleEmployees.length&&<Text style={s.empty}>لا توجد تقييمات مكتملة مستوفية لشروط النتيجة.</Text>}
      </View>}
      {adminReportTab==="EVALUATORS"&&<View style={s.card}><Text style={s.title}>تفاصيل المقيمين</Text>{adminCycleEvaluators.map((r:any)=><View key={r.evaluation_id} style={s.responseCard}>
        <Text style={s.responseTitle}>{r.employee_name} — {r.employee_number}</Text>
        <Text style={s.status}>النتيجة: {Number(r.total_score||0).toFixed(2)} / 5</Text>
        {asArray(r.evaluators_details?.evaluators).map((ev:any,i:number)=><View key={`${ev.employee_id||i}-${ev.role}`} style={{paddingVertical:5,borderTopWidth:1,borderColor:C.border}}>
          <Text style={s.status}>{performanceRoleLabels[ev.role]||ev.role}: {ev.employee_name||"غير متاح"} {ev.employee_number?`(${ev.employee_number})`:""}</Text>
          <Text style={s.smallMuted}>الحالة: {ev.status==="SUBMITTED"?"تم الإرسال":"قيد الانتظار"} — تاريخ الإرسال: {formatDateOnly(ev.submitted_at)}</Text>
        </View>)}
        <Text style={s.smallMuted}>ملخص الأدوار: {JSON.stringify(r.evaluators_details?.roles||{})}</Text>
      </View>)}<Btn title="تصدير تفاصيل المقيمين إلى Excel" secondary onPress={()=>exportPerformanceRows(adminCycleEvaluators,[["employee_number","الرقم الوظيفي"],["employee_name","الموظف المستهدف"],["total_score","النتيجة"],["evaluators_details","تفاصيل المقيمين والأدوار"],["completed_at","تاريخ الاكتمال"]],"performance_evaluators_report")}/><Btn title="تصدير سجل كل مقيّم إلى Excel" secondary onPress={exportPerformanceEvaluatorRows}/>{!adminCycleEvaluators.length&&<Text style={s.empty}>لا توجد بيانات مقيمين لتقييمات مكتملة.</Text>}</View>}
      <Btn title="إدارة الدورات" secondary onPress={()=>setScreen("performanceCyclesAdmin")}/><Btn title="العودة إلى تقييمات الأداء" secondary onPress={()=>setScreen("performanceHub")}/>
    </ScrollView>}

    {screen==="performanceFormsAdmin" && isPerformanceFormAdmin && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]} keyboardShouldPersistTaps="handled">
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("performanceHub")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>إدارة تصنيف الاستمارات</Text><Pressable onPress={async()=>{setBusy(true);try{await loadPerformanceFormAdmin();}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}} style={s.backCircle}><Ionicons name="refresh" size={22} color={C.primary}/></Pressable></View>
      <View style={s.hero}><Text style={s.heroTitle}>لوحة مسؤول تصنيف الاستمارات</Text><Text style={s.heroSub}>حساب المسؤول: 100766 — الأولوية: فردي ثم مجموعة ثم قسم ثم إدارة</Text></View>
      <View style={s.card}><View style={{flexDirection:"row-reverse",flexWrap:"wrap",gap:7}}>{[["ASSIGN","إسناد جديد"],["CURRENT","التصنيفات الحالية"],["HISTORY","سجل التغييرات"]].map(([v,l]:any)=><Pressable key={v} onPress={()=>setFormAdminTab(v)} style={[s.chip,formAdminTab===v&&s.chipActive]}><Text style={[s.chipText,formAdminTab===v&&s.white]}>{l}</Text></Pressable>)}</View></View>
      {formAdminTab==="ASSIGN"&&<>
        <View style={s.card}><Text style={s.title}>نطاق الإسناد</Text><Text style={s.sub}>اختر مستوى الإسناد. سيطبّق النظام أولوية التصنيف المعتمدة تلقائيًا.</Text><View style={s.chips}>{[["INDIVIDUAL","موظف فردي"],["GROUP","مجموعة موظفين"],["DEPARTMENT","قسم كامل"],["ADMINISTRATION","إدارة كاملة"]].map(([v,l]:any)=><Pressable key={v} onPress={()=>{setFormAdminScope(v);setFormAdminSelectedEmployee(null);setFormAdminSelectedEmployees([]);setFormAdminSelectedUnit(null);}} style={[s.chip,formAdminScope===v&&s.chipActive]}><Text style={[s.chipText,formAdminScope===v&&s.white]}>{l}</Text></Pressable>)}</View>
          <Text style={[s.label,{marginTop:16}]}>نوع الاستمارة</Text><View style={s.chips}>{formTypeOptions.map(([v,l])=><Pressable key={v} onPress={()=>setFormAdminFormType(v)} style={[s.chip,formAdminFormType===v&&s.chipActive]}><Text style={[s.chipText,formAdminFormType===v&&s.white]}>{l}</Text></Pressable>)}</View>
        </View>
        {(formAdminScope==="INDIVIDUAL"||formAdminScope==="GROUP")&&<View style={s.card}><Text style={s.title}>{formAdminScope==="INDIVIDUAL"?"اختيار الموظف":"اختيار موظفي المجموعة"}</Text><Field label="بحث بالاسم أو الرقم الوظيفي" value={formAdminScope==="INDIVIDUAL"?formAdminEmployeeSearch:formAdminGroupSearch} onChangeText={formAdminScope==="INDIVIDUAL"?setFormAdminEmployeeSearch:setFormAdminGroupSearch} placeholder="اكتب الاسم أو الرقم الوظيفي"/>
          <ScrollView style={s.bulkEmployeeList} nestedScrollEnabled keyboardShouldPersistTaps="handled">{formAdminEmployees.filter((e:any)=>{const q=(formAdminScope==="INDIVIDUAL"?formAdminEmployeeSearch:formAdminGroupSearch).trim().toLowerCase();return !q||String(e.employee_number).toLowerCase().includes(q)||String(e.employee_name).toLowerCase().includes(q);}).map((e:any)=>{const chosen=formAdminScope==="INDIVIDUAL"?formAdminSelectedEmployee?.id===e.id:formAdminSelectedEmployees.includes(e.id);return <Pressable key={e.id} onPress={()=>formAdminScope==="INDIVIDUAL"?setFormAdminSelectedEmployee(e):setFormAdminSelectedEmployees(old=>chosen?old.filter(x=>x!==e.id):[...old,e.id])} style={s.bulkEmployeeRow}><View style={[s.checkboxBox,chosen&&s.checkboxBoxActive]}>{chosen&&<Text style={s.checkboxMark}>✓</Text>}</View><View style={{flex:1}}><Text style={s.responseTitle}>{e.employee_name}</Text><Text style={s.smallMuted}>{e.employee_number}</Text></View></Pressable>;})}</ScrollView>
          {formAdminScope==="INDIVIDUAL"&&formAdminSelectedEmployee&&<><Text style={s.status}>الموظف المحدد: {formAdminSelectedEmployee.employee_name} — {formAdminSelectedEmployee.employee_number}</Text><Btn title={busy?"جاري الحفظ...":"حفظ تصنيف الموظف"} disabled={busy} onPress={saveIndividualFormAssignment}/></>}
          {formAdminScope==="GROUP"&&<><Text style={s.status}>عدد الموظفين المحددين: {formAdminSelectedEmployees.length}</Text><Field label="اسم المجموعة" value={formAdminBatchName} onChangeText={setFormAdminBatchName} placeholder="مثال: المجموعة الإدارية"/><Btn title={busy?"جاري إنشاء المجموعة...":"إنشاء المجموعة وإسناد الاستمارة"} disabled={busy||!formAdminSelectedEmployees.length} onPress={saveFormGroup}/></>}
        </View>}
        {(formAdminScope==="DEPARTMENT"||formAdminScope==="ADMINISTRATION")&&<View style={s.card}><Text style={s.title}>اختيار {formAdminScope==="DEPARTMENT"?"القسم":"الإدارة"}</Text><ScrollView style={s.bulkEmployeeList} nestedScrollEnabled keyboardShouldPersistTaps="handled">{formAdminUnits.filter((u:any)=>u.unit_type===formAdminScope).map((u:any)=><Pressable key={u.id} onPress={()=>setFormAdminSelectedUnit(u)} style={[s.bulkEmployeeRow,formAdminSelectedUnit?.id===u.id&&{backgroundColor:C.pale}]}><View style={[s.checkboxBox,formAdminSelectedUnit?.id===u.id&&s.checkboxBoxActive]}>{formAdminSelectedUnit?.id===u.id&&<Text style={s.checkboxMark}>✓</Text>}</View><Text style={[s.responseTitle,{flex:1}]}>{u.unit_name}</Text></Pressable>)}</ScrollView>{formAdminSelectedUnit&&<Text style={s.status}>الوحدة المحددة: {formAdminSelectedUnit.unit_name}</Text>}<Btn title={busy?"جاري الحفظ...":"حفظ تصنيف الوحدة"} disabled={busy||!formAdminSelectedUnit} onPress={saveFormUnitRule}/></View>}
      </>}
      {formAdminTab==="CURRENT"&&<>
        <View style={s.card}><Text style={s.title}>التخصيصات الفردية</Text>{formAdminIndividual.map((a:any)=><View key={a.employee_id} style={s.responseCard}><Text style={s.responseTitle}>{formAdminEmployeeName(a.employee_id)}</Text><Text style={s.status}>الاستمارة: {formTypeOptions.find(x=>x[0]===a.form_type)?.[1]||a.form_type}</Text><Btn title="إلغاء التخصيص الفردي" secondary onPress={()=>removeIndividualFormAssignment(a.employee_id)}/></View>)}{!formAdminIndividual.length&&<Text style={s.empty}>لا توجد تخصيصات فردية.</Text>}</View>
        <View style={s.card}><Text style={s.title}>قواعد الأقسام والإدارات</Text>{formAdminRules.map((r:any)=><View key={r.id} style={s.responseCard}><Text style={s.responseTitle}>{formAdminUnitName(r.org_unit_id)}</Text><Text style={s.status}>{r.scope_type==="DEPARTMENT"?"قسم":"إدارة"} — {formTypeOptions.find(x=>x[0]===r.form_type)?.[1]||r.form_type}</Text><Btn title="إيقاف القاعدة" secondary onPress={()=>deactivateFormUnitRule(r)}/></View>)}{!formAdminRules.length&&<Text style={s.empty}>لا توجد قواعد نشطة.</Text>}</View>
        <View style={s.card}><Text style={s.title}>المجموعات النشطة</Text>{formAdminBatches.map((b:any)=><View key={b.id} style={s.responseCard}><Pressable onPress={()=>{setFormAdminSelectedBatch(formAdminSelectedBatch?.id===b.id?null:b);setFormAdminFormType(b.form_type);}}><Text style={s.responseTitle}>{b.batch_name}</Text><Text style={s.status}>الاستمارة: {formTypeOptions.find(x=>x[0]===b.form_type)?.[1]||b.form_type}</Text></Pressable>{formAdminSelectedBatch?.id===b.id&&<><Text style={s.label}>تعديل نوع الاستمارة</Text><View style={s.chips}>{formTypeOptions.map(([v,l])=><Pressable key={v} onPress={()=>setFormAdminFormType(v)} style={[s.chip,formAdminFormType===v&&s.chipActive]}><Text style={[s.chipText,formAdminFormType===v&&s.white]}>{l}</Text></Pressable>)}</View><Btn title="حفظ تعديل المجموعة" onPress={()=>updateFormGroup(b,{form_type:formAdminFormType})}/><Btn title="إيقاف المجموعة" secondary onPress={()=>updateFormGroup(b,{is_active:false})}/></>}</View>)}{!formAdminBatches.length&&<Text style={s.empty}>لا توجد مجموعات نشطة.</Text>}</View>
      </>}
      {formAdminTab==="HISTORY"&&<View style={s.card}><Text style={s.title}>سجل تغييرات تصنيف الاستمارات</Text><Text style={s.sub}>آخر 100 عملية مسجلة بواسطة سجلات التدقيق.</Text>{formAdminHistory.map((h:any)=><View key={h.id||`${h.entity_table}-${h.entity_id}-${h.changed_at}`} style={s.responseCard}><Text style={s.responseTitle}>{h.operation} — {h.entity_table}</Text><Text style={s.status}>التاريخ: {formatDateOnly(h.changed_at)}</Text><Text style={s.smallMuted}>معرّف السجل: {h.entity_id}</Text><Text style={s.smallMuted}>القيم السابقة: {JSON.stringify(h.old_data||{})}</Text><Text style={s.smallMuted}>القيم الجديدة: {JSON.stringify(h.new_data||{})}</Text></View>)}{!formAdminHistory.length&&<Text style={s.empty}>لا توجد تغييرات مسجلة بعد.</Text>}</View>}
      <Btn title="تحديث البيانات" secondary disabled={busy} onPress={async()=>{setBusy(true);try{await loadPerformanceFormAdmin();}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}}/><Btn title="العودة إلى تقييمات الأداء" secondary onPress={()=>setScreen("performanceHub")}/>
    </ScrollView>}

    {screen==="performanceTask" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("performanceHub")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>نموذج تقييم الأداء</Text><View style={{width:42}}/></View>
      <View style={s.card}><Text style={s.title}>{performanceTypeLabels[String(pick(selectedPerformanceTask,["evaluation_type","cycle_type","type"],""))]||"تقييم الأداء"}</Text><Text style={s.sub}>تقييم الموظف: {String(pick(selectedPerformanceTask,["target_employee_name","employee_name"],"موظف"))}</Text><Text style={s.status}>دورك في التقييم: {performanceRoleLabels[String(pick(selectedPerformanceTask,["evaluator_role","role"],""))]||"مقيّم"}</Text></View>
      {performanceCriteria(selectedPerformanceTask).map((criterion:any,index:number)=>{
        const id=String(pick(criterion,["criterion_id","id","criterionId"],index));
        const label=String(pick(criterion,["criterion_name","name","title","criterion_code"],`المعيار ${index+1}`));
        const description=String(pick(criterion,["description","criterion_description"],""));
        return <View key={id} style={s.qcard}><Text style={s.qno}>المعيار {index+1}</Text><Text style={s.question}>{label}</Text>{!!description&&<Text style={s.sub}>{description}</Text>}<View style={s.scale}>{[5,4,3,2,1].map(score=><Pressable key={score} onPress={()=>setPerformanceAnswers(a=>({...a,[id]:score}))} style={[s.scaleItem,performanceAnswers[id]===score&&s.active]}><Text style={[s.val,performanceAnswers[id]===score&&s.white]}>{score}</Text><Text style={[s.lbl,performanceAnswers[id]===score&&s.white]}>{({5:"ممتاز",4:"جيد جداً",3:"جيد",2:"مقبول",1:"ضعيف"} as any)[score]}</Text></Pressable>)}</View></View>;
      })}
      <View style={s.card}><Text style={s.smallMuted}>ملاحظة: لن تظهر هويتك للموظف الذي تقيّمه.</Text><Btn title={busy?"جاري الإرسال...":"إرسال التقييم"} disabled={busy} onPress={submitPerformanceTask}/><Btn title="رجوع" secondary onPress={()=>setScreen("performanceHub")}/></View>
    </ScrollView>}

    {screen==="performanceResults" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("performanceHub")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>نتائج تقييماتي</Text><View style={{width:42}}/></View>
      <View style={s.card}><Text style={s.title}>اختر جهة التقييم</Text><View style={s.chips}>{performanceResultRoleOptions.map(([role,label])=><Pressable key={role} onPress={()=>setSelectedPerformanceResultRole(role)} style={[s.chip,selectedPerformanceResultRole===role&&s.chipActive]}><Text style={[s.chipText,selectedPerformanceResultRole===role&&s.white]}>{label}</Text></Pressable>)}</View></View>
      {groupedMyPerformanceResults().map((r:any,index:number)=>{
        const details=r.details;
        const score=performanceRoleScoreFromDetails(details,selectedPerformanceResultRole);
        if(score===null)return null;
        return <View key={r.cycle_id||index} style={s.card}>
          <Text style={s.title}>{performanceTypeLabels[String(r.evaluation_type||"")]||String(r.cycle_name||"نتيجة تقييم")}</Text>
          <Text style={s.sub}>{performanceResultRoleOptions.find((x:any)=>x[0]===selectedPerformanceResultRole)?.[1]}</Text>
          {details.filter((d:any)=>d[performanceRoleField[selectedPerformanceResultRole]]!==null&&d[performanceRoleField[selectedPerformanceResultRole]]!==undefined).map((d:any,i:number)=><View key={`${d.criterion_id}-${i}`} style={s.responseCard}><Text style={s.responseTitle}>{d.criterion_name}</Text><Text style={s.status}>الدرجة: {Number(d[performanceRoleField[selectedPerformanceResultRole]]).toFixed(2)} / 5</Text><Text style={s.smallMuted}>الوزن: {d.criterion_weight??1}</Text></View>)}
          <Text style={[s.status,{fontWeight:"900",marginTop:8}]}>الإجمالي: {score.toFixed(2)} / 5</Text><Text style={s.status}>النسبة: {(score/5*100).toFixed(2)}%</Text>
        </View>;
      })}
      {!groupedMyPerformanceResults().length&&<View style={s.card}><Text style={s.empty}>لا توجد نتائج متاحة حاليًا أو لم تكتمل شروط اعتماد النتائج.</Text></View>}
      {groupedMyPerformanceResults().length>0&&!groupedMyPerformanceResults().some((r:any)=>performanceRoleScoreFromDetails(r.details,selectedPerformanceResultRole)!==null)&&<View style={s.card}><Text style={s.empty}>لا توجد نتيجة معتمدة لهذا الدور في الدورات المتاحة.</Text></View>}
      <Btn title="تصدير نتائج هذا الدور إلى Excel" secondary onPress={()=>{
        const rows=groupedMyPerformanceResults().flatMap((r:any)=>{
          const details=r.details;
          const score=performanceRoleScoreFromDetails(details,selectedPerformanceResultRole);
          if(score===null)return [];
          return details.filter((d:any)=>d[performanceRoleField[selectedPerformanceResultRole]]!==null&&d[performanceRoleField[selectedPerformanceResultRole]]!==undefined).map((d:any)=>({cycle_name:r.cycle_name,role:performanceRoleLabels[selectedPerformanceResultRole],criterion_name:d.criterion_name,criterion_weight:d.criterion_weight,criterion_score:d[performanceRoleField[selectedPerformanceResultRole]],total_score:score,percentage:score/5*100}));
        });
        return exportPerformanceRows(rows,[["cycle_name","الدورة"],["role","دور التقييم"],["criterion_name","البند"],["criterion_weight","الوزن"],["criterion_score","الدرجة"],["total_score","الإجمالي من 5"],["percentage","النسبة %"]],"my_performance_role_results");
      }}/>
      <Btn title="رجوع" secondary onPress={()=>setScreen("performanceHub")}/>
    </ScrollView>}

    {screen==="employee" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.card}><Text style={s.title}>بيانات الموظف</Text><Text style={s.sub}>{selectedSurvey?.survey_name}</Text>
        <View style={s.readonly}><Text style={s.label}>اسم الموظف</Text><Text style={s.readonlyText}>{employee?.employee_name}</Text></View>
        <View style={s.readonly}><Text style={s.label}>الرقم الوظيفي</Text><Text style={s.readonlyText}>{employee?.employee_number}</Text></View>
        <Choices label="القسم" values={DEPARTMENTS} value={department} onChange={setDepartment}/>
        <Choices label="الدرجة الوظيفية" values={GRADES} value={grade} onChange={setGrade}/>
        <Field label="سنوات الخدمة" value={years} onChangeText={setYears} keyboardType="numeric" placeholder="من 1 إلى 30"/>
        <Choices label="المؤهل" values={QUALIFICATIONS} value={qualification} onChange={setQualification}/>
        <Btn title={busy?"جاري التحقق...":"متابعة إلى الأسئلة"} disabled={busy} onPress={startSurvey}/>
        <Btn title="رجوع" secondary onPress={()=>setScreen("surveyHub")}/>
      </View>
    </ScrollView>}

    {screen==="survey" && <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}>
      <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
        <View style={s.card}><Text style={s.title}>{selectedSurvey?.survey_name}</Text><Text style={s.sub}>أجبت عن {Object.keys(answers).length} من {questions.length} — {progress}%</Text><View style={s.progress}><View style={[s.fill,{width:`${progress}%`}]}/></View></View>
        {Array.from(new Set<number>(questions.map(q=>q.domain_no))).sort((a,b)=>a-b).map(d=>{
          const group=questions.filter(q=>q.domain_no===d); const domainName=group[0]?.domain_name||`المجال ${d}`;
          return <View key={d}><Text style={s.domain}>{domainName}</Text>{group.map(q=><View key={q.question_no} style={s.qcard}>
            <Text style={s.qno}>السؤال {q.question_no}</Text><Text style={s.question}>{q.question_text}</Text>
            <View style={s.scale}>{(selectedSurvey?.id===3?SCALE_LOYALTY:selectedSurvey?.id===2?SCALE_2:SCALE_1).map(x=><Pressable key={x[0]} onPress={()=>setAnswers(a=>({...a,[q.question_no]:x[0]}))} style={[s.scaleItem,answers[q.question_no]===x[0]&&s.active]}><Text style={[s.val,answers[q.question_no]===x[0]&&s.white]}>{x[0]}</Text><Text style={[s.lbl,answers[q.question_no]===x[0]&&s.white]}>{x[1]}</Text></Pressable>)}</View>
          </View>)}</View>;
        })}
        {selectedSurvey?.id===1 && <View style={s.qcard}><Text style={s.qno}>ملاحظة مفتوحة</Text><Text style={s.question}>الأسباب التي أثرت على معنوياتك.</Text><TextInput value={reason} onChangeText={setReason} multiline style={[s.input,{height:100,textAlignVertical:"top"}]} placeholder="اكتب الأسباب إن وجدت..."/></View>}
        <Btn title={busy?"جاري الحفظ...":"إرسال الاستبيان"} disabled={busy} onPress={submit}/><Btn title="رجوع" secondary onPress={()=>setScreen("employee")}/>
      </ScrollView>
    </KeyboardAvoidingView>}

    {screen==="result" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}><View style={s.card}><Text style={s.done}>✓</Text><Text style={s.title}>تم تسجيل الاستبيان بنجاح</Text><Text style={s.body}>تم حفظ إجاباتك وحساب متوسطات المجالات والنتيجة الإجمالية.</Text>{result&&<><Score title="المجال الأول" v={result.d1}/><Score title="المجال الثاني" v={result.d2}/><Score title="المجال الثالث" v={result.d3}/><Score title="النتيجة الإجمالية" v={result.total} total/></>}<Btn title="إنهاء" onPress={reset}/></View></ScrollView>}

    {screen==="admin" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>لوحة إدارة الاستبيانات</Text><Text style={s.heroSub}>{employee?.employee_name} — مدير النظام</Text></View>
      <View style={s.card}><Text style={s.title}>اختيار الاستبيان</Text><View style={s.chips}>{catalog.map(sv=><Pressable key={sv.id} onPress={()=>{setAdminSurveyId(sv.id);setPeriodStart(sv.period?.start_at?formatDateOnly(sv.period.start_at):"");setPeriodEnd(sv.period?.end_at?formatDateOnly(sv.period.end_at):"");setPeriodEnabled(!!sv.period?.is_enabled);loadAdmin(sv.id);}} style={[s.chip,adminSurveyId===sv.id&&s.chipActive]}><Text style={[s.chipText,adminSurveyId===sv.id&&s.white]}>{sv.survey_name}</Text></Pressable>)}</View>
        <Text style={s.sectionTitle}>مؤشرات المشاركة</Text><View style={s.metrics}><Metric title="عدد المشاركات" value={String(adminStats.count)}/><Metric title="المتوسط العام" value={`${adminStats.overall.toFixed(2)} / 5`}/></View>
        <Text style={s.sectionTitle}>الرسم البياني لمتوسطات المجالات</Text>
        {adminSurveyId===3 ? <><AverageBar title="الولاء الوظيفي" value={adminStats.d1}/><AverageBar title="المتوسط العام" value={adminStats.overall}/></> : <><AverageBar title="المجال الأول" value={adminStats.d1}/><AverageBar title="المجال الثاني" value={adminStats.d2}/><AverageBar title="المجال الثالث" value={adminStats.d3}/><AverageBar title="المتوسط العام" value={adminStats.overall}/></>}
        <Text style={s.sub}>قراءة المؤشر: 4.50–5 ممتاز، 3.50–أقل من 4.50 جيد جداً، 2.50–أقل من 3.50 جيد، 1.50–أقل من 2.50 مقبول، وأقل من 1.50 ضعيف.</Text>
        <Btn title={busy?"جاري التحديث...":"تحديث النتائج"} secondary disabled={busy} onPress={()=>loadAdmin(adminSurveyId)}/>
      </View>
      <View style={s.card}><Text style={s.title}>إدارة فترة الاستبيان</Text><Text style={s.sub}>اكتب التاريخ بصيغة يوم/شهر/سنة، مثال: 1/1/2026 إلى 1/5/2026. اترك الحقل فارغاً لعدم وضع حد زمني.</Text>
        <Field label="بداية الاستبيان" value={periodStart} onChangeText={setPeriodStart} placeholder="1/1/2026"/>
        <Field label="نهاية الاستبيان" value={periodEnd} onChangeText={setPeriodEnd} placeholder="1/5/2026"/>
        <Pressable onPress={()=>setPeriodEnabled(v=>!v)} style={s.toggle}><Text style={s.label}>تفعيل استقبال المشاركات</Text><Text style={[s.toggleValue,periodEnabled&&{color:C.success}]}>{periodEnabled?"مفعّل":"مغلق"}  ◉</Text></Pressable>
        <Btn title="حفظ فترة الاستبيان" disabled={busy} onPress={updatePeriod}/>
      </View>
      <View style={s.card}><Text style={s.title}>الإجابات المسجلة</Text><Text style={s.sub}>اضغط على أي مشاركة لعرض إجاباتها التفصيلية.</Text>
        <View style={s.exportRow}><Pressable onPress={exportCsv} style={s.exportBtn}><Text style={s.exportText}>تصدير Excel (CSV)</Text></Pressable><Pressable onPress={exportPdf} style={s.exportBtn}><Text style={s.exportText}>تصدير PDF</Text></Pressable></View>
        {adminRows.map(r=><View key={r.id} style={s.responseCard}><Pressable onPress={()=>setSelectedResponse(selectedResponse===r.id?null:r.id)}><Text style={s.responseTitle}>{r.employee_name||"موظف"} — {r.employee_number}</Text><Text style={s.sub}>{r.department} | المتوسط: {Number(r.overall_average||0).toFixed(2)} / 5</Text><Text style={s.smallMuted}>{new Date(r.submitted_at).toLocaleString("ar")}</Text></Pressable>
          {selectedResponse===r.id && <View style={s.answerList}>{(r.answers||[]).map((a:any)=><View key={`${r.id}-${a.question_no}`} style={s.answerLine}><Text style={s.answerText}>{a.question_no}. {a.question_text||`السؤال ${a.question_no}`}</Text><Text style={s.answerValue}>{a.answer_value} / 5</Text></View>)}</View>}
        </View>)}
        {!adminRows.length&&<Text style={s.empty}>لا توجد مشاركات مسجلة لهذا الاستبيان حتى الآن.</Text>}
      </View>
      <Btn title="تسجيل الخروج" secondary onPress={logout}/>
    </ScrollView>}

    {screen==="employees" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>إدارة ملفات الموظفين</Text><Text style={s.heroSub}>عرض وبحث وتحديث بيانات الموظفين وفق الصلاحيات الممنوحة</Text></View>
      <View style={s.card}>
        <Text style={s.title}>ملخص السجل الوظيفي</Text>
        <View style={s.metrics}>
          <Metric title="إجمالي السجلات المحملة" value={String(employeesRows.length)}/>
          <Metric title="الموظفون النشطون" value={String(activeEmployeesCount)}/>
          <Metric title="غير النشطين" value={String(inactiveEmployeesCount)}/>
        </View>
        <Field label="البحث عن موظف" value={employeeSearch} onChangeText={setEmployeeSearch} placeholder="الاسم أو الرقم الوظيفي أو المسمى"/>
        <Text style={s.sub}>يعرض التطبيق أول 100 نتيجة مطابقة. اضغط على الموظف لعرض بياناته.</Text>
        {filteredEmployees.map((r:any)=><Pressable key={String(r.id)} onPress={()=>{
          setSelectedEmployeeRecord(r);
          setEditEmployeeJobTitle(String(r.job_title||""));
          setEditEmployeeActive(r.is_active===true);
        }} style={[s.responseCard,selectedEmployeeRecord?.id===r.id&&{borderColor:C.primary,backgroundColor:C.pale}]}>
          <Text style={s.responseTitle}>{r.employee_name||"بدون اسم"} — {r.employee_number}</Text>
          <Text style={s.smallMuted}>{r.job_title||"المسمى الوظيفي غير محدد"}</Text>
          <Text style={[s.status,{color:r.is_active===true?C.success:C.primary}]}>{r.is_active===true?"نشط":"غير نشط"}</Text>
        </Pressable>)}
        {!filteredEmployees.length&&<Text style={s.empty}>لا توجد نتائج مطابقة للبحث.</Text>}
        <Btn title="تحديث قائمة الموظفين" secondary disabled={busy} onPress={async()=>{setBusy(true);try{await loadEmployees();}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}}/>
      </View>
      {selectedEmployeeRecord&&<View style={s.card}>
        <Text style={s.title}>بيانات الموظف المحدد</Text>
        <View style={s.readonly}><Text style={s.label}>اسم الموظف</Text><Text style={s.readonlyText}>{selectedEmployeeRecord.employee_name||"—"}</Text></View>
        <View style={s.readonly}><Text style={s.label}>الرقم الوظيفي</Text><Text style={s.readonlyText}>{selectedEmployeeRecord.employee_number}</Text></View>
        {systemAdmin||permissions.EMPLOYEES_UPDATE ? <>
          <Field label="المسمى الوظيفي" value={editEmployeeJobTitle} onChangeText={setEditEmployeeJobTitle} placeholder="المسمى الوظيفي"/>
          <Pressable onPress={()=>setEditEmployeeActive(v=>!v)} style={s.toggle}>
            <Text style={s.label}>حالة ملف الموظف</Text>
            <Text style={[s.toggleValue,{color:editEmployeeActive?C.success:C.primary}]}>{editEmployeeActive?"نشط — يسمح بتسجيل الدخول":"غير نشط — يمنع تسجيل الدخول"} ◉</Text>
          </Pressable>
          <Btn title="حفظ تعديلات الموظف" disabled={busy} onPress={saveEmployeeRecord}/>
        </> : <Text style={s.sub}>حسابك يملك صلاحية العرض فقط، ولا يملك صلاحية تعديل بيانات الموظفين.</Text>}
      </View>}
      <Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/>
    </ScrollView>}

    {screen==="module" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      {activeModule!=="reports"&&<View style={s.screenTopBar}><Pressable onPress={()=>{setScreen("dashboard");setModuleSelected(null);}} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>{moduleConfig[activeModule].title}</Text><View style={{width:42}} /></View>}
      {activeModule!=="reports"&&<View style={s.moduleTabs}>
        <Pressable onPress={()=>{setModuleShowForm(false);setGrievanceEntryChoice(null);}} style={[s.moduleTab,!moduleShowForm&&s.moduleTabActive]}>
          <Text style={[s.moduleTabText,!moduleShowForm&&s.moduleTabTextActive]}>التقارير</Text>
        </Pressable>
        <Pressable onPress={()=>{resetModuleForm();setGrievanceEntryChoice(null);setModuleShowForm(true);}} style={[s.moduleTab,moduleShowForm&&s.moduleTabActive]}>
          <Text style={[s.moduleTabText,moduleShowForm&&s.moduleTabTextActive]}>{activeModule==="grievances"?"تقديم شكوى / تظلم":activeModule==="suggestions"?"تقديم مقترح":activeModule==="services"?"تقديم طلب":"طلب عهدة"}</Text>
        </Pressable>
      </View>}
      {activeModule!=="reports"&&moduleTabCanReview(activeModule)&&<View style={s.card}><View style={s.roleTabs}><Pressable onPress={()=>setModuleTab("mine")} style={[s.roleTab,moduleTab==="mine"&&s.roleTabActive]}><Text style={[s.roleTabText,moduleTab==="mine"&&s.roleTabTextActive]}>طلباتي / مشاركاتي</Text></Pressable><Pressable onPress={()=>setModuleTab("manage")} style={[s.roleTab,moduleTab==="manage"&&s.roleTabActive]}><Text style={[s.roleTabText,moduleTab==="manage"&&s.roleTabTextActive]}>إدارة ومراجعة</Text></Pressable></View></View>}

      {activeModule==="reports" ? <>
        {(Object.entries(reportRows) as [string,any[]][]).map(([view,rows])=><View key={view} style={s.card}><Text style={s.title}>{({v_hr_dashboard_summary:"ملخص لوحة الموارد البشرية",v_hr_pending_approval_dashboard:"الموافقات المعلقة",v_admin_service_kpi:"مؤشرات الخدمات الإدارية",v_suggestions_kpi:"مؤشرات المقترحات",v_grievances_kpi:"مؤشرات الشكاوى",v_grievance_investigation_kpi:"مؤشرات التحقيقات",v_admin_service_status:"حالات طلبات الخدمات",v_suggestions_status:"حالات المقترحات",v_grievances_status:"حالات الشكاوى"} as any)[view]||view}</Text>{rows.length?rows.slice(0,30).map((r:any,i:number)=><View key={i} style={s.responseCard}><Text style={s.answerText}>{Object.entries(r).map(([k,v])=>`${k}: ${v??"—"}`).join(" | ")}</Text></View>):<Text style={s.empty}>لا توجد بيانات متاحة.</Text>}</View>)}
      </> : <>
        {!moduleShowForm&&<View style={s.card}>
          <View style={s.sectionHeaderRow}><Text style={s.sectionTitle}>{activeModule==="grievances"?"تقرير الشكاوى والتظلمات":activeModule==="suggestions"?"تقرير المقترحات":activeModule==="services"?"تقرير الخدمات الإدارية":"تقرير العهد والأصول"}</Text><Text style={s.smallMuted}>{filteredModuleRows.length} سجل</Text></View>
          <Text style={s.sub}>اضغط على أي تقرير لعرض تفاصيل مراحل الاعتماد.</Text>

          <View style={s.statusFilterRow}>
            {[
              ["ALL","الكل"],["REVIEW","تحت المراجعة"],["APPROVED","المقبولة"],["REJECTED","المرفوضة"]
            ].map(([v,l])=><Pressable key={v} onPress={()=>setModuleStatusFilter(v as any)} style={[s.statusFilter,moduleStatusFilter===v&&s.statusFilterActive]}>
              <Text style={[s.statusFilterText,moduleStatusFilter===v&&s.statusFilterTextActive]}>{l}</Text>
            </Pressable>)}
          </View>

          <Field label="البحث" value={moduleSearch} onChangeText={setModuleSearch} placeholder="الاسم أو الرقم أو الحالة"/>
          <View style={s.reportFilterGrid}>
            <DatePickerField label="من تاريخ" value={moduleFrom} onChange={setModuleFrom} rangeStart={moduleFrom} rangeEnd={moduleTo}/>
            <DatePickerField label="إلى تاريخ" value={moduleTo} onChange={setModuleTo} rangeStart={moduleFrom} rangeEnd={moduleTo}/>
          </View>
          {moduleDepartmentOptions.length>0&&<PickerField label="القسم" placeholder="كل الأقسام" values={[{value:"ALL",label:"كل الأقسام"},...moduleDepartmentOptions.map((v:string)=>({value:v,label:v}))]} value={moduleDepartment} onChange={setModuleDepartment} searchable={moduleDepartmentOptions.length>5}/>}
          {moduleDestinationOptions.length>0&&<PickerField label="الوجهة" placeholder="كل الوجهات" values={[{value:"ALL",label:"كل الوجهات"},...moduleDestinationOptions.map((v:string)=>({value:v,label:v}))]} value={moduleDestination} onChange={setModuleDestination} searchable={moduleDestinationOptions.length>5}/>}
          {moduleServiceOptions.length>0&&<PickerField label="نوع الخدمة" placeholder="كل الأنواع" values={[{value:"ALL",label:"كل الأنواع"},...moduleServiceOptions.map((v:string)=>({value:v,label:v}))]} value={moduleServiceType} onChange={setModuleServiceType} searchable={moduleServiceOptions.length>5}/>}
          <View style={s.sortChoices}>{[{value:"NEWEST",label:"الأحدث"},{value:"OLDEST",label:"الأقدم"},{value:"STATUS",label:"حسب الحالة"}].map(o=><Pressable key={o.value} onPress={()=>setModuleSort(o.value)} style={[s.sortChoice,moduleSort===o.value&&s.sortChoiceActive]}><Text style={[s.sortChoiceText,moduleSort===o.value&&s.sortChoiceTextActive]}>{o.label}</Text></Pressable>)}</View>
          <View style={s.filterFooter}><Pressable style={s.resetFilterButton} onPress={()=>{setModuleSearch("");setModuleStatusFilter("ALL");setModuleFrom("");setModuleTo("");setModuleDestination("ALL");setModuleDepartment("ALL");setModuleServiceType("ALL");setModuleSort("NEWEST");}}><Text style={s.resetFilterText}>إعادة تعيين الفلاتر</Text></Pressable></View>
          {filteredModuleRows.filter((r:any)=>moduleTab==="manage" || systemAdmin || String(pick(r,["requester_employee_number","employee_number","complainant_employee_number","requester_user_id","submitted_by","created_by"],""))===String(employee?.employee_number||(employee as any)?.user_id||"") || String(r.current_holder_employee_id||"")===String((employee as any)?.id||"")).map((r:any,i:number)=>{
            const status=String(pick(r,["status","asset_status","assignment_status","condition_status"],"—"));
            const currentStage=String(pick(r,["current_stage","stage"],"—"));
            const stageStates=getStageStates(r);
            return <Pressable key={String(r.id||i)} onPress={()=>selectModuleRow(r)} style={[s.grievanceReportItem,moduleSelected?.id===r.id&&s.grievanceReportItemActive]}>
              <View style={s.reportTopRow}>
                <View style={[s.statusPill,{backgroundColor:/REJECTED|رفض|مرفوض/i.test(status)?"#FDECEC":/APPROVED|COMPLETED|CLOSED|IMPLEMENTED|اعتماد|موافق|مغلق/i.test(status)?"#EAF7EF":"#FFF5EF"}]}>
                  <Text style={[s.statusPillText,{color:/REJECTED|رفض|مرفوض/i.test(status)?C.primary:/APPROVED|COMPLETED|CLOSED|IMPLEMENTED|اعتماد|موافق|مغلق/i.test(status)?C.success:C.primary}]}>{requestHubStatusLabel(status)}</Text>
                </View>
                <View style={s.reportTitleBlock}>
                  <Text style={s.reportItemTitle}>{String(pick(r,[activeModule==="assets"?"asset_name":activeModule==="grievances"?"subject":activeModule==="suggestions"?"title":"title","request_number","grievance_number","suggestion_number","asset_code","id"],"سجل"))}</Text>
                  <Text style={s.smallMuted}>{activeModule==="services"?`${String(pick(r,["request_number"],"بدون رقم"))} | المرحلة: ${currentStage}`:`${formatDateOnly(pick(r,["created_at","submission_date","assigned_at"],null))} | المرحلة: ${currentStage}`}</Text>
                </View>
              </View>
              <View style={s.routeBox}>
                <Text style={s.routeLabel}>حالة مسار الاعتمادات</Text>
                <View style={s.stageRow}>
                  <Text style={s.stageTitle}>المسؤول المباشر</Text>
                  <View style={[s.stageBadge,{backgroundColor:stageStates.manager.bg}]}><Text style={[s.stageBadgeText,{color:stageStates.manager.color}]}>{stageStates.manager.label}</Text></View>
                </View>
                <View style={s.stageRow}>
                  <Text style={s.stageTitle}>الخدمات الإدارية</Text>
                  <View style={[s.stageBadge,{backgroundColor:stageStates.services.bg}]}><Text style={[s.stageBadgeText,{color:stageStates.services.color}]}>{stageStates.services.label}</Text></View>
                </View>
                <View style={s.stageRow}>
                  <Text style={s.stageTitle}>المراجعة</Text>
                  <View style={[s.stageBadge,{backgroundColor:stageStates.review.bg}]}><Text style={[s.stageBadgeText,{color:stageStates.review.color}]}>{stageStates.review.label}</Text></View>
                </View>
              </View>
              <Text style={s.answerText}>{String(pick(r,["description","subject","title","notes"],""))}</Text>
            </Pressable>;
          })}
          {!filteredModuleRows.length&&<Text style={s.empty}>{activeModule==="assets"&&!systemAdmin?"لا توجد عهد حالية مرتبطة بحسابك.":"لا توجد سجلات مطابقة."}</Text>}
          {(systemAdmin||permissions[moduleConfig[activeModule].create])&&activeModule!=="assets"&&<Btn title={`تقديم ${moduleConfig[activeModule].label}`} onPress={()=>{resetModuleForm();setGrievanceEntryChoice(null);setModuleShowForm(true);}}/>}
          {(systemAdmin||permissions.ASSETS_ASSIGN)&&activeModule==="assets"&&<Btn title="تسجيل عهدة / تسليم أصل" onPress={()=>{resetModuleForm();setModuleShowForm(true);}}/>}
        </View>}

        {moduleShowForm&&<View style={s.card}><Text style={s.title}>{activeModule==="assets"?"تسجيل عهدة / أصل":activeModule==="grievances"?(grievanceEntryChoice==="APPEAL"?"تقديم تظلم":"تقديم شكوى / تظلم"):activeModule==="suggestions"?"تقديم مقترح":"طلب تصريح / خدمة إدارية"}</Text>
          {activeModule==="grievances"&&!grievanceEntryChoice&&<>
            <Text style={s.sub}>اختر نوع الطلب الذي تريد تقديمه.</Text>
            <View style={s.grievanceChoiceRow}>
              <Pressable style={s.grievanceChoice} onPress={()=>{setGrievanceEntryChoice("GRIEVANCE");setModuleType("GENERAL");}}><Ionicons name="alert-circle-outline" size={30} color={C.primary}/><Text style={s.grievanceChoiceTitle}>تقديم شكوى</Text><Text style={s.smallMuted}>عرض شكوى تتعلق بواقعة أو إجراء أو تصرف.</Text></Pressable>
              <Pressable style={s.grievanceChoice} onPress={()=>{setGrievanceEntryChoice("APPEAL");setModuleType("APPEAL");}}><Ionicons name="return-down-forward-outline" size={30} color={C.primary}/><Text style={s.grievanceChoiceTitle}>تقديم تظلم</Text><Text style={s.smallMuted}>التظلم من قرار أو إجراء أو نتيجة.</Text></Pressable>
            </View>
          </>}
          {activeModule==="assets"&&<><Field label="رمز الأصل" value={moduleExtra} onChangeText={setModuleExtra} placeholder="مثال: AST-0001"/><Field label="اسم الأصل" value={moduleTitle} onChangeText={setModuleTitle} placeholder="اسم الأصل"/><PickerField label="تصنيف الأصل" placeholder="اختر تصنيف الأصل" values={moduleLookups.map((x:any)=>({value:String(x.id),label:String(pick(x,["category_name","category_code"],"تصنيف"))}))} value={moduleCategory} onChange={setModuleCategory} searchable={moduleLookups.length>6}/><Field label="الرقم الوظيفي للعهدة" value={moduleEmployeeNo} onChangeText={setModuleEmployeeNo} keyboardType="numeric" placeholder="رقم الموظف المستلم"/><Field label="تفاصيل الأصل" value={moduleDescription} onChangeText={setModuleDescription} placeholder="الوصف" multiline/></>}
          {activeModule==="grievances"&&grievanceEntryChoice&&<><PickerField label="التصنيف" placeholder="اختر التصنيف" values={moduleLookups.map((x:any)=>({value:String(x.id),label:String(pick(x,["category_name","category_code"],"تصنيف"))}))} value={moduleCategory} onChange={setModuleCategory} searchable={moduleLookups.length>6}/><Field label="نوع الشكوى" value={moduleType} onChangeText={setModuleType} placeholder="GENERAL"/><Field label="العنوان" value={moduleTitle} onChangeText={setModuleTitle} placeholder="عنوان الشكوى"/><Field label="التفاصيل" value={moduleDescription} onChangeText={setModuleDescription} placeholder="تفاصيل الشكوى" multiline/><PickerField label="الفرع" placeholder="اختر الفرع" values={[{value:"NAQIL",label:"النقيل"},{value:"ADMINISTRATION",label:"الإدارة"}]} value={moduleBranch} onChange={setModuleBranch} searchable={false}/><Pressable onPress={()=>chooseGrievanceAttachment()} style={s.attachmentButton}><Ionicons name="attach-outline" size={21} color={C.primary}/><Text style={s.attachmentButtonText}>{grievanceAttachment?`المرفق: ${grievanceAttachment.fileName||"صورة"}`:"إرفاق مرفق"}</Text></Pressable>{grievanceAttachment?.uri&&<View style={s.attachmentPreview}><Text style={s.smallMuted}>تم اختيار المرفق وسيتم رفعه مع الطلب.</Text><Pressable onPress={()=>setGrievanceAttachment(null)}><Text style={s.changeType}>حذف المرفق</Text></Pressable></View>}<Pressable onPress={()=>setModuleAnonymous(v=>!v)} style={s.toggle}><Text style={s.label}>الشكوى المجهولة</Text><Text style={[s.toggleValue,{color:moduleAnonymous?C.success:C.muted}]}>{moduleAnonymous?"مفعلة":"غير مفعلة"}</Text></Pressable><Field label="الإجراء المطلوب" value={moduleExtra} onChangeText={setModuleExtra} placeholder="ما الإجراء الذي تطلبه؟" multiline/></>}
          {activeModule==="suggestions"&&<><PickerField label="التصنيف" placeholder="اختر التصنيف" values={moduleLookups.map((x:any)=>({value:String(x.id),label:String(pick(x,["category_name","category_code"],"تصنيف"))}))} value={moduleCategory} onChange={setModuleCategory} searchable={moduleLookups.length>6}/><Field label="العنوان" value={moduleTitle} onChangeText={setModuleTitle} placeholder="عنوان المقترح"/><Field label="التفاصيل" value={moduleDescription} onChangeText={setModuleDescription} placeholder="تفاصيل المقترح" multiline/><Field label="الفائدة المتوقعة" value={moduleExtra} onChangeText={setModuleExtra} placeholder="ما الفائدة المتوقعة؟" multiline/><Field label="الإجراء المطلوب" value={moduleActionRequested} onChangeText={setModuleActionRequested} placeholder="الإجراء المقترح للتنفيذ" multiline/><PickerField label="الفرع" placeholder="اختر الفرع" values={[{value:"NAQIL",label:"النقيل"},{value:"ADMINISTRATION",label:"الإدارة"}]} value={moduleBranch} onChange={setModuleBranch} searchable={false}/></>}
          {activeModule==="services"&&<><PickerField label="نوع التصريح / الخدمة" placeholder="اختر نوع التصريح / الخدمة" values={moduleLookups.map((x:any)=>({value:String(x.id),label:String(pick(x,["service_name","service_code"],"خدمة"))}))} value={moduleCategory} onChange={setModuleCategory} searchable={moduleLookups.length>6}/><Field label="العنوان" value={moduleTitle} onChangeText={setModuleTitle} placeholder="عنوان الطلب"/><Field label="التفاصيل" value={moduleDescription} onChangeText={setModuleDescription} placeholder="تفاصيل الطلب" multiline/><PickerField label="الفرع" placeholder="اختر الفرع" values={[{value:"NAQIL",label:"النقيل"},{value:"ADMINISTRATION",label:"الإدارة"}]} value={moduleBranch} onChange={setModuleBranch} searchable={false}/><DatePickerField label="التاريخ المطلوب" value={moduleRequiredDate} onChange={setModuleRequiredDate}/></>}
          <Btn title={activeModule==="grievances"?(grievanceEntryChoice==="APPEAL"?"إرسال التظلم":"إرسال الشكوى"):"إرسال الطلب"} disabled={busy|| (activeModule==="grievances"&&!grievanceEntryChoice)} onPress={saveModuleRecord}/><Btn title="إلغاء" secondary onPress={resetModuleForm}/>
        </View>}

        {moduleSelected&&<View style={s.card}><Text style={s.title}>تفاصيل السجل ومسار الاعتماد</Text>
          {(()=>{
            const st=getStageStates(moduleSelected);
            return <View style={s.routeBox}>
              <Text style={s.routeLabel}>مراحل اعتماد الطلب</Text>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>المسؤول المباشر</Text>
                <View style={[s.stageBadge,{backgroundColor:st.manager.bg}]}><Text style={[s.stageBadgeText,{color:st.manager.color}]}>{st.manager.label}</Text></View>
              </View>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>الخدمات الإدارية</Text>
                <View style={[s.stageBadge,{backgroundColor:st.services.bg}]}><Text style={[s.stageBadgeText,{color:st.services.color}]}>{st.services.label}</Text></View>
              </View>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>المراجعة</Text>
                <View style={[s.stageBadge,{backgroundColor:st.review.bg}]}><Text style={[s.stageBadgeText,{color:st.review.color}]}>{st.review.label}</Text></View>
              </View>
            </View>;
          })()}

          {activeModule==="services"&&<><View style={[s.metrics,{marginTop:10}]}><Metric title="رقم الطلب" value={String(pick(moduleSelected,["request_number"],"—"))}/><Metric title="الحالة" value={requestHubStatusLabel(pick(moduleSelected,["status"],"—"))}/></View><View style={s.metrics}><Metric title="المرحلة" value={String(pick(moduleSelected,["current_stage"],"—"))}/><Metric title="المسؤول" value={String(pick(moduleSelected,["current_assignee","manager_employee_number","services_approver_employee_number"],"—"))}/></View></>}
          {activeModule!=="services"&&Object.entries(moduleSelected).map(([k,v])=><View key={k} style={s.answerLine}><Text style={s.answerText}>{k}: {String(v??"—")}</Text></View>)}
          {activeModule==="assets"&&<><Text style={s.sectionTitle}>العهدة والإجراءات</Text>{moduleRelatedRows.map((a:any)=><View key={String(a.id)} style={s.responseCard}><Text style={s.responseTitle}>الموظف: {String(pick(a,["employee_id"],"—"))}</Text><Text style={s.smallMuted}>الحالة: {String(pick(a,["assignment_status"],"—"))} | الاستلام: {String(pick(a,["assigned_at"],"—"))}</Text><Text style={s.smallMuted}>الإرجاع: {String(pick(a,["returned_at"],"لم يرجع بعد"))}</Text></View>)}{(systemAdmin||permissions.ASSETS_ASSIGN||permissions.ASSETS_UPDATE||permissions.ASSETS_MAINTAIN||permissions.ASSETS_MOVE||permissions.ASSETS_DISPOSE)&&<><Field label="رقم الموظف" value={moduleEmployeeNo} onChangeText={setModuleEmployeeNo} keyboardType="numeric" placeholder="رقم الموظف"/><Field label="ملاحظات / سبب الإجراء" value={moduleNotes} onChangeText={setModuleNotes} placeholder="التفاصيل"/><PickerField label="حالة الأصل عند الإرجاع" placeholder="اختر حالة الأصل" values={[["new","جديد"],["excellent","ممتاز"],["good","جيد"],["fair","مقبول"],["poor","ضعيف"],["damaged","تالف"]].map(([value,label])=>({value,label}))} value={moduleCondition} onChange={setModuleCondition} searchable={false}/><View style={s.chips}>{(systemAdmin||permissions.ASSETS_ASSIGN)&&<Btn title="استلام / تسليم" onPress={()=>runModuleAction("assign")}/>}{(systemAdmin||permissions.ASSETS_ASSIGN)&&<Btn title="إرجاع" secondary onPress={()=>runModuleAction("return")}/>}{(systemAdmin||permissions.ASSETS_MOVE)&&<Btn title="نقل" secondary onPress={()=>runModuleAction("move")}/>}{(systemAdmin||permissions.ASSETS_MAINTAIN)&&<Btn title="صيانة" secondary onPress={()=>runModuleAction("maintenance")}/>}{(systemAdmin||permissions.ASSETS_UPDATE)&&<Btn title="فحص" secondary onPress={()=>runModuleAction("inspection")}/>}</View></>}</>}
          {activeModule==="grievances"&&<><Text style={s.sectionTitle}>التحقيقات المرتبطة</Text><Field label="نطاق التحقيق / ملاحظات" value={moduleNotes} onChangeText={setModuleNotes} placeholder="تفاصيل نطاق التحقيق"/><Btn title="إنشاء تحقيق" onPress={()=>runModuleAction("new_investigation")}/>{moduleRelatedRows.map((inv:any)=><View key={String(inv.id)} style={s.responseCard}><Text style={s.responseTitle}>{inv.investigation_number||"تحقيق"} — {inv.investigation_status}</Text><Text style={s.answerText}>{inv.investigation_title||""}</Text></View>)}<Field label="نتائج التحقيق" value={investigationFindings} onChangeText={setInvestigationFindings} placeholder="النتائج" multiline/><Field label="التوصيات" value={investigationRecommendations} onChangeText={setInvestigationRecommendations} placeholder="التوصيات" multiline/><Field label="الخلاصة" value={investigationConclusion} onChangeText={setInvestigationConclusion} placeholder="الخلاصة" multiline/><Btn title="بدء التحقيق" secondary onPress={()=>runModuleAction("start_investigation")}/><Btn title="إكمال التحقيق" secondary onPress={()=>runModuleAction("complete_investigation")}/></>}
          {activeModule==="suggestions"&&<><Text style={s.sectionTitle}>التقييم والقرار والتنفيذ</Text><Text style={s.body}>الحالة الحالية: {String(pick(moduleSelected,["status"],"—"))}</Text><Text style={s.body}>التقييم: {String(pick(moduleSelected,["evaluation","evaluation_score","evaluation_result"],"لم يتم التقييم بعد"))}</Text><Text style={s.body}>القرار: {String(pick(moduleSelected,["management_decision","decision"],"لم يصدر بعد"))}</Text><Text style={s.body}>التنفيذ: {String(pick(moduleSelected,["implementation_status","implementation_notes"],"غير محدد"))}</Text><Field label="قرار / ملاحظات" value={moduleNotes} onChangeText={setModuleNotes} placeholder="ملاحظات الإدارة"/><View style={s.chips}>{[["UNDER_REVIEW","قيد المراجعة"],["APPROVED","معتمد"],["REJECTED","مرفوض"],["REFERRED","محال"],["IN_PROGRESS","قيد التنفيذ"],["IMPLEMENTED","منفذ"],["CLOSED","مغلق"]].map(([v,l])=><Pressable key={v} onPress={()=>runModuleAction(v)} style={s.chip}><Text style={s.chipText}>{l}</Text></Pressable>)}</View></>}
          {activeModule==="services"&&<><Text style={s.sectionTitle}>إجراءات الموافقة والتنفيذ</Text><Field label="ملاحظات الإجراء" value={moduleNotes} onChangeText={setModuleNotes} placeholder="ملاحظات" multiline/><View style={s.chips}><Btn title="اعتماد" onPress={()=>runModuleAction("approve")}/><Btn title="إرجاع" secondary onPress={()=>runModuleAction("return")}/><Btn title="رفض" secondary onPress={()=>runModuleAction("reject")}/><Btn title="بدء التنفيذ" secondary onPress={()=>runModuleAction("start")}/><Btn title="إكمال" secondary onPress={()=>runModuleAction("complete")}/><Btn title="إغلاق" secondary onPress={()=>runModuleAction("close")}/></View></>}
        </View>}
      </>}
      <Btn title="العودة إلى الرئيسية" secondary onPress={()=>{setScreen("dashboard");setModuleSelected(null);}}/>
    </ScrollView>}

    {screen==="assetRequest" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>طلب عهدة</Text><Text style={s.heroSub}>طلب جهاز أو أصل من أصول الشركة لاستخدامه في العمل.</Text></View>
      <View style={s.card}>
        <Text style={s.body}>مقدم الطلب: {employee?.employee_name||"—"} | الرقم الوظيفي: {employee?.employee_number||"—"}</Text>
        <Field label="الجهاز أو الأصل المطلوب" value={assetRequestName} onChangeText={setAssetRequestName} placeholder="مثال: حاسوب محمول، هاتف، طابعة، أثاث..." />
        <Field label="سبب الاحتياج" value={assetRequestReason} onChangeText={setAssetRequestReason} placeholder="وضح طبيعة العمل والحاجة إلى الأصل" multiline />
        <Field label="المواصفات أو ملاحظات إضافية (اختياري)" value={assetRequestSpecs} onChangeText={setAssetRequestSpecs} placeholder="المواصفات المطلوبة إن وجدت" multiline />
        <Text style={s.sub}>مسار الطلب: المدير المباشر ← الخدمات الإدارية ← المراجعة.</Text>
        <Btn title="إرسال طلب العهدة" disabled={busy} onPress={submitAssetRequest}/>
        <Btn title="رجوع" secondary onPress={()=>setScreen("employeeRequestsHub")}/>
      </View>
    </ScrollView>}

    {screen==="employeeRequestsHub" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.screenTopBar}>
        <Pressable onPress={()=>setScreen("dashboard")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable>
        <Text style={s.screenTopTitle}>طلبات الموظفين</Text>
        <View style={{width:42}} />
      </View>

      <View style={s.requestHubTabs}>
        {[
          ["ALL","كل الطلبات"],["ASSET","طلب عهدة"],["SERVICE","طلب تصريح"],
          ["GRIEVANCE","تقديم شكوى"],["APPEAL","تقديم تظلم"],["SUGGESTION","تقديم مقترح"]
        ].map(([v,l])=><Pressable key={v} onPress={()=>setRequestHubTab(v)} style={[s.requestHubTab,requestHubTab===v&&s.requestHubTabActive]}>
          <Text style={[s.requestHubTabText,requestHubTab===v&&s.requestHubTabTextActive]}>{l}</Text>
        </Pressable>)}
      </View>

      <View style={s.requestSearchRow}>
        <View style={s.requestSearchBox}><Ionicons name="search-outline" size={19} color={C.muted}/><TextInput value={requestHubSearch} onChangeText={setRequestHubSearch} placeholder="ابحث بالاسم أو رقم الطلب..." placeholderTextColor="#8A8F96" style={s.requestSearchInput} textAlign="right"/></View>
        <Pressable onPress={()=>setRequestHubFilterOpen(true)} style={s.requestFilterButton}><Ionicons name="options-outline" size={20} color="#FFFFFF"/><Text style={s.requestFilterButtonText}>تصفية {requestHubActiveFilterCount?`(${requestHubActiveFilterCount})`:""}</Text></Pressable>
      </View>
      <View style={s.statusFilterRow}>
        {[
          ["ALL","الكل"],["REVIEW","تحت المراجعة"],["APPROVED","مقبولة"],["REJECTED","مرفوضة"],["RETURNED","معادة"],["IN_PROGRESS","قيد التنفيذ"]
        ].map(([v,l])=><Pressable key={v} onPress={()=>setRequestHubStatus(v)} style={[s.statusFilter,requestHubStatus===v&&s.statusFilterActive]}>
          <Text style={[s.statusFilterText,requestHubStatus===v&&s.statusFilterTextActive]}>{l}</Text>
        </Pressable>)}
      </View>

      {(employeeRequests.is_manager||employeeRequests.is_services||employeeRequests.is_review)&&<View style={s.card}>
        <Text style={s.title}>اعتماد الطلبات المحالة إليك</Text>
        <Field label="ملاحظات القرار / سبب الرفض" value={moduleNotes} onChangeText={setModuleNotes} placeholder="أدخل الملاحظات، وهي إلزامية عند الرفض" multiline/>

        {employeeRequests.is_manager && employeeRequests.manager.map((r:any) => (
          <View key={`mgr-${String(r.id)}`} style={s.responseCard}>
            <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
            <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number}</Text>
            <Text style={s.answerText}>{r.description || r.reason || ""}</Text>
            <View style={s.chips}>
              <RequestActionButton title="قبول وتحويل" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
              <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
              <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"المسؤول المباشر")}/>
            </View>
          </View>
        ))}

        {employeeRequests.is_services && employeeRequests.services.map((r:any) => (
          <View key={`srv-${String(r.id)}`} style={s.responseCard}>
            <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
            <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number}</Text>
            <Text style={s.answerText}>{r.description || ""}</Text>
            <View style={s.chips}>
              <RequestActionButton title="قبول / اعتماد" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
              <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
              <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"الخدمات الإدارية")}/>
            </View>
          </View>
        ))}

        {employeeRequests.is_review && employeeRequests.review.map((r:any) => (
          <View key={`rev-${String(r.id)}`} style={s.responseCard}>
            <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
            <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number}</Text>
            <Text style={s.answerText}>{r.description || ""}</Text>
            <View style={s.chips}>
              <RequestActionButton title="اعتماد" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
              <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
              <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"المراجعة")}/>
            </View>
          </View>
        ))}
      </View>}

      <View style={s.card}>
        <View style={s.sectionHeaderRow}><Text style={s.sectionTitle}>جميع الطلبات</Text><Text style={s.smallMuted}>{requestHubFiltered.length} طلب</Text></View>
        {requestHubFiltered.map((r:any,i:number)=>{
          const status=String(r._status||r.status||"");
          const stage=String(r.current_stage||r.stage||"—");
          const st=getStageStates(r);
          return <Pressable key={`${r._source}-${r.id||i}`} onPress={()=>{setModuleSelected(r);setActiveModule(r._type==="ASSET_REQUEST"?"assets":r._type==="GRIEVANCE"||r._type==="APPEAL"?"grievances":r._type==="SUGGESTION"?"suggestions":"services");setScreen("module");setModuleShowForm(false);}} style={s.requestHubCard}>
            <View style={s.requestHubTop}>
              <View style={[s.statusPill,{backgroundColor:/REJECTED/.test(status)?"#FDECEC":/APPROVED|COMPLETED|CLOSED|IMPLEMENTED/.test(status)?"#EAF7EF":"#FFF5EF"}]}>
                <Text style={[s.statusPillText,{color:/REJECTED/.test(status)?C.primary:/APPROVED|COMPLETED|CLOSED|IMPLEMENTED/.test(status)?C.success:C.primary}]}>{requestHubStatusLabel(status)}</Text>
              </View>
              <View style={{flex:1}}>
                <Text style={s.requestHubTitle}>{requestHubTypeLabel(r)}</Text>
                <Text style={s.smallMuted}>{String(pick(r,["title","subject","asset_description","case_number","request_number"],"طلب موظف"))}</Text>
              </View>
            </View>
            <Text style={s.smallMuted}>مقدم الطلب: {String(pick(r,["requester_employee_name","employee_name","requester_employee_number"],"—"))}</Text>
            <Text style={s.smallMuted}>رقم الطلب: {String(pick(r,["case_number","request_number"],"—"))}  •  المرحلة: {stage}</Text>
            <Text style={s.smallMuted}>التاريخ: {formatDateOnly(pick(r,["created_at","submission_date"],null))}</Text>
            <View style={s.routeBox}>
              <Text style={s.routeLabel}>مسار الاعتمادات</Text>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>المسؤول المباشر</Text>
                <View style={[s.stageBadge,{backgroundColor:st.manager.bg}]}><Text style={[s.stageBadgeText,{color:st.manager.color}]}>{st.manager.label}</Text></View>
              </View>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>الخدمات الإدارية</Text>
                <View style={[s.stageBadge,{backgroundColor:st.services.bg}]}><Text style={[s.stageBadgeText,{color:st.services.color}]}>{st.services.label}</Text></View>
              </View>
              <View style={s.stageRow}>
                <Text style={s.stageTitle}>المراجعة</Text>
                <View style={[s.stageBadge,{backgroundColor:st.review.bg}]}><Text style={[s.stageBadgeText,{color:st.review.color}]}>{st.review.label}</Text></View>
              </View>
            </View>
          </Pressable>;
        })}
        {!requestHubFiltered.length&&<View style={s.emptyPanel}><Ionicons name="documents-outline" size={42} color="#B7BEC7"/><Text style={s.empty}>لا توجد طلبات بهذه الفلترة.</Text></View>}
      </View>

      <Btn title="تحديث الطلبات" secondary disabled={busy} onPress={async()=>{await loadRequestHub();await loadEmployeeRequests();}}/>
      <Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/>
    </ScrollView>}

    {screen==="employeeRequests" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}>
        <Text style={s.heroTitle}>طلبات الموظفين</Text>
        <Text style={s.heroSub}>الطلبات المحالة إلى حسابك حسب مرحلة الاعتماد.</Text>
      </View>
      <View style={s.card}><Field label="ملاحظات القرار / سبب الرفض" value={moduleNotes} onChangeText={setModuleNotes} placeholder="أدخل الملاحظات، وهي إلزامية عند الرفض" multiline/></View>

      {employeeRequests.is_manager && (
        <View style={s.card}>
          <Text style={s.title}>المدير المباشر</Text>
          <Text style={s.sub}>طلبات العهد والشكاوى والتظلمات والتصاريح المحالة إليك.</Text>
          {employeeRequests.manager.map((r:any) => (
            <View key={String(r.id)} style={s.responseCard}>
              <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
              <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number} | الحالة: {r.status}</Text>
              <Text style={s.answerText}>{r.case_number || ""}{r.reason?`\nسبب الطلب: ${r.reason}`:""}{r.description?`\nالتفاصيل: ${r.description}`:""}{r.specifications?`\nالمواصفات: ${r.specifications}`:""}</Text>
              <View style={s.chips}>
                <RequestActionButton title="قبول وتحويل" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
                <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
                <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"المدير المباشر")}/>
              </View>
            </View>
          ))}
          {!employeeRequests.manager.length && (
            <Text style={s.empty}>لا توجد طلبات معلقة للمدير المباشر.</Text>
          )}
        </View>
      )}

      {employeeRequests.is_services && (
        <View style={s.card}>
          <Text style={s.title}>الخدمات الإدارية</Text>
          <Text style={s.sub}>طلبات الموظفين المحالة إلى الخدمات.</Text>
          {employeeRequests.services.map((r:any) => (
            <View key={String(r.id)} style={s.responseCard}>
              <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
              <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number} | الحالة: {r.status || "—"}</Text>
              <Text style={s.answerText}>{r.description || ""}</Text>
              <View style={s.chips}>
                <RequestActionButton title="قبول / اعتماد" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
                <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
                <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"الخدمات الإدارية")}/>
              </View>
            </View>
          ))}
          {!employeeRequests.services.length && (
            <Text style={s.empty}>لا توجد طلبات معلقة للخدمات الإدارية.</Text>
          )}
        </View>
      )}

      {employeeRequests.is_review && (
        <View style={s.card}>
          <Text style={s.title}>المراجعة</Text>
          <Text style={s.sub}>طلبات الموظفين المحالة إلى المراجعة.</Text>
          {employeeRequests.review.map((r:any) => (
            <View key={String(r.id)} style={s.responseCard}>
              <Text style={s.responseTitle}>{requestHubTypeLabel(r)}</Text>
              <Text style={s.smallMuted}>طلب من الموظف: {r.requester_employee_name || r.requester_employee_number} | الحالة: {r.status || "—"}</Text>
              <Text style={s.answerText}>{r.description || ""}</Text>
              <View style={s.chips}>
                <RequestActionButton title="اعتماد" kind="approve" disabled={busy} onPress={()=>decideRequestAtStage(r,"APPROVED")}/>
                <RequestActionButton title="رفض" kind="reject" disabled={busy} onPress={()=>decideRequestAtStage(r,"REJECTED")}/>
                <RequestActionButton title="طباعة" kind="print" onPress={()=>printEmployeeRequest(r,"المراجعة")}/>
              </View>
            </View>
          ))}
          {!employeeRequests.review.length && (
            <Text style={s.empty}>لا توجد طلبات معلقة للمراجعة.</Text>
          )}
        </View>
      )}

      <Btn title="تحديث الطلبات" secondary disabled={busy} onPress={loadEmployeeRequests} />
      <Btn title="العودة إلى الرئيسية" secondary onPress={() => setScreen("dashboard")} />
    </ScrollView>}

    {screen==="notifications" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>الإشعارات والإجراءات المعلقة</Text><Text style={s.heroSub}>متابعة الطلبات التي تحتاج إلى إجراء من حسابك.</Text></View>
      <View style={s.card}>
        <View style={s.noticeRow}><View style={s.noticeIcon}><Ionicons name="notifications-outline" size={24} color={C.primary}/></View><View style={{flex:1}}><Text style={s.title}>ملخص الإجراءات</Text><Text style={s.sub}>الشكاوى: {pendingCounts.grievances} | المقترحات: {pendingCounts.suggestions}</Text><Text style={s.sub}>الخدمات: {pendingCounts.services} | الاستبيانات: {pendingCounts.surveys}</Text></View></View>
      </View>
      {pendingCounts.grievances>0&&<View style={s.card}><Text style={s.title}>الشكاوى والتظلمات</Text><Text style={s.sub}>يوجد {pendingCounts.grievances} سجل يحتاج إلى متابعة.</Text><Btn title="فتح الشكاوى" secondary onPress={()=>openModule("grievances")}/></View>}
      {pendingCounts.suggestions>0&&<View style={s.card}><Text style={s.title}>المقترحات</Text><Text style={s.sub}>يوجد {pendingCounts.suggestions} مقترحاً يحتاج إلى متابعة.</Text><Btn title="فتح المقترحات" secondary onPress={()=>openModule("suggestions")}/></View>}
      {pendingCounts.services>0&&<View style={s.card}><Text style={s.title}>الخدمات الإدارية</Text><Text style={s.sub}>يوجد {pendingCounts.services} طلب خدمة يحتاج إلى متابعة.</Text><Btn title="فتح الخدمات" secondary onPress={()=>openModule("services")}/></View>}
      {pendingCounts.surveys>0&&<View style={s.card}><Text style={s.title}>الاستبيانات</Text><Text style={s.sub}>توجد {pendingCounts.surveys} فترة/إجراء متاح للمراجعة.</Text><Btn title="فتح الاستبيانات" secondary onPress={async()=>{setBusy(true);try{await loadCatalog();setSurveyTab("manage");setScreen("surveyHub");}catch(e:any){showAppAlert("تعذر الفتح",errText(e));}finally{setBusy(false);}}}/></View>}
      {!pendingCounts.grievances&&!pendingCounts.suggestions&&!pendingCounts.services&&!pendingCounts.surveys&&<View style={s.card}><Text style={s.empty}>لا توجد إجراءات معلقة حالياً.</Text></View>}
      <Btn title="تحديث الإشعارات" secondary disabled={busy} onPress={loadPendingCounts}/>
    </ScrollView>}

    {screen==="settings" && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>الإعدادات</Text><Text style={s.heroSub}>إدارة حسابك وإعدادات التطبيق.</Text></View>
      <View style={s.card}><View style={s.profileHead}><View style={s.profileIcon}><Ionicons name="person-outline" size={30} color={C.primary}/></View><View style={{flex:1}}><Text style={s.title}>{employee?.employee_name||"المستخدم"}</Text><Text style={s.sub}>الرقم الوظيفي: {employee?.employee_number||"—"}</Text></View></View>
        <Btn title="تسجيل الخروج" secondary onPress={logout}/>
      </View>
    </ScrollView>}

    {screen==="orgStructure" && orgStructureAdmin && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]} keyboardShouldPersistTaps="handled">
      <View style={s.screenTopBar}><Pressable onPress={()=>setScreen("dashboard")} style={s.backCircle}><Ionicons name="arrow-forward" size={25} color={C.text}/></Pressable><Text style={s.screenTopTitle}>الهيكل التنظيمي</Text><Pressable onPress={openOrgStructure} style={s.backCircle}><Ionicons name="refresh" size={22} color={C.primary}/></Pressable></View>
      <View style={s.hero}><Text style={s.heroTitle}>إدارة الهيكل التنظيمي</Text><Text style={s.heroSub}>الموظف ← رئيس القسم ← مدير الإدارة</Text></View>
      <View style={s.card}>
        <View style={{flexDirection:"row-reverse",flexWrap:"wrap",gap:8}}>
          <View style={[s.metric,{minWidth:"45%"}]}><Text style={s.metricValue}>{orgUnits.filter((u:any)=>u.unit_type==="ADMINISTRATION").length}</Text><Text style={s.metricTitle}>الإدارات</Text></View>
          <View style={[s.metric,{minWidth:"45%"}]}><Text style={s.metricValue}>{orgUnits.filter((u:any)=>u.unit_type==="DEPARTMENT").length}</Text><Text style={s.metricTitle}>الأقسام</Text></View>
          <View style={[s.metric,{minWidth:"45%"}]}><Text style={s.metricValue}>{orgEmployees.length}</Text><Text style={s.metricTitle}>إجمالي الموظفين</Text></View>
          <View style={[s.metric,{minWidth:"45%"}]}><Text style={s.metricValue}>{orgEmployees.filter((e:any)=>!!e.org_unit_id).length}</Text><Text style={s.metricTitle}>المربوطون بأقسام</Text></View>
        </View>
        <Text style={s.sub}>اختر الإدارة أو أحد أقسامها لإدارة المسؤولين والموظفين. لم يتم توزيع الموظفين تلقائيًا اعتمادًا على المسميات القديمة؛ يتم الربط من هذه الشاشة لتجنب أي تعيين غير مؤكد.</Text>
      </View>
      <View style={s.card}><Text style={s.title}>الإدارات والأقسام</Text>
        {orgUnits.filter((u:any)=>u.unit_type==="ADMINISTRATION").map((admin:any)=>{
          const adminPosition=orgPositions.find((p:any)=>p.unit_id===admin.id&&p.position_code==="ADMIN_MANAGER");
          const adminManager=adminPosition?orgEmployeeById(adminPosition.employee_id):null;
          const children=orgUnits.filter((u:any)=>u.unit_type==="DEPARTMENT"&&u.parent_unit_id===admin.id);
          const adminSelected=orgSelectedUnitCode===admin.unit_code;
          return <View key={admin.id} style={{borderWidth:1,borderColor:adminSelected?C.primary:C.border,borderRadius:13,padding:11,marginTop:10,backgroundColor:adminSelected?C.pale:"#FFFFFF"}}>
            <Pressable onPress={()=>{setOrgSelectedUnitCode(admin.unit_code);setOrgSelectedPositionEmployee(null);setOrgSelectedDepartmentEmployee(null);}} style={{flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between"}}>
              <View style={{flex:1}}><Text style={s.responseTitle}>{admin.unit_name}</Text><Text style={s.smallMuted}>مدير الإدارة: {adminManager?`${adminManager.employee_name} (${adminManager.employee_number})`:"غير معيّن"}</Text></View>
              <Ionicons name={adminSelected?"chevron-down":"chevron-back"} size={20} color={C.primary}/>
            </Pressable>
            <View style={{flexDirection:"row-reverse",flexWrap:"wrap",gap:7,marginTop:10}}>{children.map((dep:any)=>{
              const headPosition=orgPositions.find((p:any)=>p.unit_id===dep.id&&p.position_code==="DEPARTMENT_HEAD");
              const head=headPosition?orgEmployeeById(headPosition.employee_id):null;
              const chosen=orgSelectedUnitCode===dep.unit_code;
              return <Pressable key={dep.id} onPress={()=>{setOrgSelectedUnitCode(dep.unit_code);setOrgSelectedPositionEmployee(null);setOrgSelectedDepartmentEmployee(null);}} style={[s.chip,chosen&&s.chipActive,{minWidth:"46%"}]}><Text style={[s.chipText,chosen&&s.white,{fontWeight:"800"}]}>{dep.unit_name}</Text><Text style={[s.smallMuted,chosen&&{color:"#FFFFFF"}]}>{head?`الرئيس: ${head.employee_name}`:"رئيس القسم: غير معيّن"}</Text></Pressable>;
            })}</View>
          </View>;
        })}
      </View>
      {selectedOrgUnit&&<View style={s.card}>
        <Text style={s.title}>{selectedOrgUnit.unit_name}</Text>
        <Text style={s.sub}>{selectedOrgUnit.unit_type==="ADMINISTRATION"?"تعيين مدير الإدارة المسؤول عن رؤساء الأقسام التابعة لها.":"تعيين رئيس القسم وربط الموظفين بهذا القسم."}</Text>
        <View style={s.selectedPanel}>
          <Text style={s.label}>{selectedOrgPositionCode==="ADMIN_MANAGER"?"المسؤول الحالي: مدير الإدارة":"المسؤول الحالي: رئيس القسم"}</Text>
          {selectedOrgPositionEmployee?<><Text style={s.responseTitle}>{selectedOrgPositionEmployee.employee_name} — {selectedOrgPositionEmployee.employee_number}</Text><Text style={s.smallMuted}>منذ: {formatDateOnly(selectedOrgPosition.valid_from)}</Text><Btn title="إلغاء تعيين المسؤول الحالي" secondary disabled={busy} onPress={removeOrgPosition}/></>:<Text style={s.empty}>لا يوجد مسؤول معيّن لهذه الوحدة حاليًا.</Text>}
        </View>
        <PickerField label="البحث عن موظف لتعيينه" placeholder="ابحث واختر الموظف" values={orgPositionEmployeeResults.map((emp:any)=>({value:String(emp.id),label:`${emp.employee_name} — ${emp.employee_number}`,description:emp.job_title||"المسمى الوظيفي غير محدد"}))} value={String(orgSelectedPositionEmployee?.id||"")} onChange={(id)=>setOrgSelectedPositionEmployee(orgPositionEmployeeResults.find((emp:any)=>String(emp.id)===id)||null)} searchable/>
        {orgSelectedPositionEmployee&&<View style={s.selectedPanel}><Text style={s.responseTitle}>الموظف المختار: {orgSelectedPositionEmployee.employee_name} — {orgSelectedPositionEmployee.employee_number}</Text><Btn title={selectedOrgPositionCode==="ADMIN_MANAGER"?"تعيين مدير الإدارة":"تعيين رئيس القسم"} disabled={busy} onPress={saveOrgPosition}/></View>}
      </View>}
      {selectedOrgUnit?.unit_type==="DEPARTMENT"&&<View style={s.card}>
        <Text style={s.title}>موظفو قسم {selectedOrgUnit.unit_name}</Text>
        <Text style={s.sub}>اختر موظفًا لربطه بهذا القسم. إذا كان مرتبطًا بقسم آخر فسيُنقل مباشرة إلى القسم المحدد.</Text>
        <PickerField label="الموظف" placeholder="ابحث واختر موظفًا لربطه بالقسم" values={orgDepartmentEmployeeResults.map((emp:any)=>({value:String(emp.id),label:`${emp.employee_name} — ${emp.employee_number}`,description:emp.org_unit_id===selectedOrgUnit.id?"مرتبط بهذا القسم":`القسم الحالي: ${orgUnitName(emp.org_unit_id)}`}))} value={String(orgSelectedDepartmentEmployee?.id||"")} onChange={(id)=>setOrgSelectedDepartmentEmployee(orgDepartmentEmployeeResults.find((emp:any)=>String(emp.id)===id)||null)} searchable/>
        {orgSelectedDepartmentEmployee&&<View style={s.selectedPanel}><Text style={s.responseTitle}>{orgSelectedDepartmentEmployee.employee_name} — {orgSelectedDepartmentEmployee.employee_number}</Text><Text style={s.smallMuted}>القسم الحالي: {orgUnitName(orgSelectedDepartmentEmployee.org_unit_id)}</Text><Btn title="ربط / نقل الموظف إلى هذا القسم" disabled={busy||orgSelectedDepartmentEmployee.org_unit_id===selectedOrgUnit.id} onPress={assignOrgEmployeeToDepartment}/></View>}
        <Text style={s.sectionTitle}>الموظفون المرتبطون بالقسم ({orgEmployeesInSelectedDepartment.length})</Text>
        {orgEmployeesInSelectedDepartment.slice(0,250).map((emp:any)=>{const direct=orgDirectManagers.find((m:any)=>m.employee_number===emp.employee_number);return <View key={emp.id} style={[s.responseCard,{flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",gap:8}]}><View style={{flex:1}}><Text style={s.responseTitle}>{emp.employee_name}</Text><Text style={s.smallMuted}>{emp.employee_number} — {emp.job_title||"المسمى غير محدد"}</Text><Text style={s.smallMuted}>{direct?`المسؤول المباشر: ${direct.direct_manager_name} (${direct.direct_manager_number})`:"المسؤول المباشر غير محدد بعد"}</Text></View><Pressable onPress={()=>removeOrgEmployeeFromDepartment(emp)} style={s.smallAction}><Text style={s.smallActionText}>فك الارتباط</Text></Pressable></View>;})}
        {!orgEmployeesInSelectedDepartment.length&&<Text style={s.empty}>لا يوجد موظفون مرتبطون بهذا القسم حتى الآن.</Text>}
      </View>}
      <View style={s.card}><Text style={s.sub}>تنبيه: تغيير رئيس القسم أو مدير الإدارة يحدّث المسؤول المباشر المحسوب في عرض الهيكل التنظيمي. لا يتم تعديل مسارات الموافقات القديمة تلقائيًا في هذه المرحلة.</Text><Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/></View>
    </ScrollView>}

    {screen==="workflow" && systemAdmin && <ScrollView contentContainerStyle={[s.container,{paddingBottom:105}]}>
      <View style={s.hero}><Text style={s.heroTitle}>مسارات الموافقات</Text><Text style={s.heroSub}>إعداد المدير المباشر ومسؤولي الخدمات والمراجعة حسب الفرع</Text></View>
      <View style={s.card}><Text style={s.title}>1. تعيين المدير المباشر لموظف واحد</Text><Text style={s.sub}>ابحث بالاسم أو الرقم الوظيفي، ثم اختر الموظف من القائمة المنسدلة. البحث يشمل جميع الموظفين النشطين المحملين من قاعدة البيانات.</Text>
        <PickerField label="الموظف" placeholder="ابحث واختر الموظف بالاسم أو الرقم" values={filteredWorkflowEmployees.map((r:any)=>({value:employeeNoOf(r),label:`${employeeNameOf(r)} — ${employeeNoOf(r)}`}))} value={employeeNoOf(workflowSelectedEmployee)} onChange={(no)=>{const r=filteredWorkflowEmployees.find((x:any)=>employeeNoOf(x)===no);if(!r)return;setWorkflowSelectedEmployee(r);setWorkflowManager(String(pick(r,["manager_employee_number","manager_number"],"")));const branch=String(pick(r,["branch_code"],""));if(branch)setWorkflowBranch(branch);}} searchable/>
        {workflowSelectedEmployee&&<View style={s.selectedPanel}><Text style={s.label}>الموظف المحدد: {employeeNameOf(workflowSelectedEmployee)} ({employeeNoOf(workflowSelectedEmployee)})</Text>
          <PickerField label="الفرع" placeholder="اختر الفرع" values={workflowData.branches.map((b:any)=>({value:branchCodeOf(b),label:branchNameOf(b)}))} value={workflowBranch} onChange={setWorkflowBranch} searchable={workflowData.branches.length>6}/>
          <PickerField label="المدير المباشر" placeholder="اختر المدير المباشر" values={workflowData.managers.map((m:any)=>({value:employeeNoOf(m),label:`${employeeNameOf(m)} (${employeeNoOf(m)})`}))} value={workflowManager} onChange={setWorkflowManager} searchable/>
          <Btn title="حفظ تعيين الموظف" disabled={busy} onPress={saveEmployeeWorkflowAssignment}/>
        </View>}
      </View>
      <View style={s.card}><Text style={s.title}>2. إسناد مجموعة موظفين إلى مدير مباشر</Text><Text style={s.sub}>اختر المدير أولاً، ثم ابحث عن الموظفين وحددهم دفعة واحدة. يمكنك تحديد كل نتائج البحث أو إلغاء تحديدها. لا يقتصر الاختيار على أول عدد من الموظفين.</Text>
        <Text style={s.label}>المدير المباشر</Text>
        <PickerField label="المدير المباشر" placeholder="ابحث واختر المدير بالاسم أو الرقم" values={filteredBulkManagers.map((m:any)=>({value:employeeNoOf(m),label:`${employeeNameOf(m)} — ${employeeNoOf(m)}`}))} value={workflowBulkManager} onChange={setWorkflowBulkManager} searchable/>
        <PickerField label="فرع التعيين" placeholder="اختر الفرع" values={workflowData.branches.map((b:any)=>({value:branchCodeOf(b),label:branchNameOf(b)}))} value={workflowBranch} onChange={setWorkflowBranch} searchable={workflowData.branches.length>6}/>
        <Text style={s.label}>البحث وتحديد الموظفين</Text><TextInput value={workflowBulkEmployeeSearch} onChangeText={setWorkflowBulkEmployeeSearch} style={s.input} placeholder="الاسم أو الرقم الوظيفي" placeholderTextColor="#9AA3AD" textAlign="right"/>
        <View style={s.bulkActions}><Text style={s.smallMuted}>المحددون: {workflowBulkSelectedEmployees.length} من إجمالي {workflowData.employees.length}</Text><View style={s.bulkActionButtons}><Pressable onPress={()=>setWorkflowBulkSelectedEmployees(prev=>Array.from(new Set([...prev,...filteredBulkEmployees.map((r:any)=>employeeNoOf(r))])))} style={s.smallAction}><Text style={s.smallActionText}>تحديد نتائج البحث</Text></Pressable><Pressable onPress={()=>setWorkflowBulkSelectedEmployees(prev=>prev.filter(no=>!filteredBulkEmployees.some((r:any)=>employeeNoOf(r)===no)))} style={s.smallAction}><Text style={s.smallActionText}>إلغاء نتائج البحث</Text></Pressable><Pressable onPress={()=>setWorkflowBulkSelectedEmployees([])} style={s.smallAction}><Text style={s.smallActionText}>إلغاء الكل</Text></Pressable></View></View>
        <ScrollView nestedScrollEnabled style={s.bulkEmployeeList} keyboardShouldPersistTaps="handled">{filteredBulkEmployees.map((r:any)=>{const no=employeeNoOf(r);const checked=workflowBulkSelectedEmployees.includes(no);return <Pressable key={no} onPress={()=>setWorkflowBulkSelectedEmployees(prev=>checked?prev.filter(x=>x!==no):[...prev,no])} style={s.bulkEmployeeRow}><View style={[s.checkboxBox,checked&&s.checkboxBoxActive]}><Text style={s.checkboxMark}>{checked?"✓":""}</Text></View><View style={{flex:1}}><Text style={s.dropdownOptionText}>{employeeNameOf(r)}</Text><Text style={s.smallMuted}>{no} | {String(pick(r,["branch_name"],"الفرع غير محدد"))}</Text></View></Pressable>;})}{!filteredBulkEmployees.length&&<Text style={s.empty}>لا توجد نتائج مطابقة.</Text>}</ScrollView>
        <Btn title={`حفظ تعيين ${workflowBulkSelectedEmployees.length} موظفاً للمدير`} disabled={busy||!workflowBulkSelectedEmployees.length||!workflowBulkManager} onPress={saveBulkWorkflowAssignments}/>
      </View>
      <View style={s.card}><Text style={s.title}>3. إدارة المديرين المباشرين</Text><Text style={s.sub}>اختر موظفاً من نتائج البحث أعلاه ثم أضف أو أزل عنه دور المدير المباشر. لا يمكن إزالة مدير لديه موظفون مرتبطون بتعيين نشط.</Text>
        {workflowSelectedEmployee&&<><Text style={s.body}>{employeeNameOf(workflowSelectedEmployee)} — {employeeNoOf(workflowSelectedEmployee)}</Text><Text style={s.status}>{managerNumbers.has(employeeNoOf(workflowSelectedEmployee))?"لديه حالياً دور مدير مباشر":"ليس لديه دور مدير مباشر"}</Text><Btn title={managerNumbers.has(employeeNoOf(workflowSelectedEmployee))?"إزالة دور المدير المباشر":"إضافة دور المدير المباشر"} secondary={!managerNumbers.has(employeeNoOf(workflowSelectedEmployee))} disabled={busy} onPress={()=>changeManagerRole(workflowSelectedEmployee,!managerNumbers.has(employeeNoOf(workflowSelectedEmployee)))}/></>}
        <Text style={s.sectionTitle}>المديرون المعتمدون حالياً</Text>
        {workflowData.managers.map((m:any)=><View key={employeeNoOf(m)} style={s.responseCard}><Text style={s.responseTitle}>{employeeNameOf(m)} — {employeeNoOf(m)}</Text></View>)}
      </View>
      <View style={s.card}><Text style={s.title}>4. مسؤولو الخدمات والمراجعة حسب الفرع</Text><Text style={s.sub}>تغيير مسؤول المرحلة لا يغيّر تسلسل الموافقات: المدير المباشر ← الخدمات الإدارية ← المراجعة.</Text>
        <PickerField label="الفرع" placeholder="اختر الفرع" values={workflowData.branches.map((b:any)=>({value:branchCodeOf(b),label:branchNameOf(b)}))} value={workflowBranch} onChange={setWorkflowBranch} searchable={workflowData.branches.length>6}/>
        <Text style={s.label}>مرحلة الموافقة</Text><View style={s.chips}><Pressable onPress={()=>setWorkflowApproverRole("SERVICES_ADMIN")} style={[s.chip,workflowApproverRole==="SERVICES_ADMIN"&&s.chipActive]}><Text style={[s.chipText,workflowApproverRole==="SERVICES_ADMIN"&&s.white]}>الخدمات الإدارية</Text></Pressable><Pressable onPress={()=>setWorkflowApproverRole("REQUEST_AUDITOR")} style={[s.chip,workflowApproverRole==="REQUEST_AUDITOR"&&s.chipActive]}><Text style={[s.chipText,workflowApproverRole==="REQUEST_AUDITOR"&&s.white]}>المراجعة</Text></Pressable></View>
        <Text style={s.label}>الموظف المسؤول الجديد</Text><Field label="الرقم الوظيفي للمسؤول" value={workflowApproverEmployee} onChangeText={setWorkflowApproverEmployee} keyboardType="numeric" placeholder="أدخل الرقم الوظيفي"/>
        {workflowSelectedEmployee&&<Btn title={`استخدام الموظف المحدد: ${employeeNameOf(workflowSelectedEmployee)}`} secondary onPress={()=>setWorkflowApproverEmployee(employeeNoOf(workflowSelectedEmployee))}/>}
        <Btn title="حفظ مسؤول المرحلة" disabled={busy} onPress={saveBranchApprover}/>
        <Text style={s.sectionTitle}>التعيينات الحالية</Text>
        {workflowData.branch_approvers.map((a:any,i:number)=><View key={String(pick(a,["id"],i))} style={s.responseCard}><Text style={s.responseTitle}>{String(pick(a,["branch_name","branch_code"],"فرع"))} — {pick(a,["role_code"],"")==="SERVICES_ADMIN"?"الخدمات الإدارية":"المراجعة"}</Text><Text style={s.smallMuted}>{employeeNameOf(a)} — {employeeNoOf(a)}</Text></View>)}
      </View>
      <Btn title="تحديث البيانات" secondary disabled={busy} onPress={async()=>{setBusy(true);try{await loadWorkflowManagementData();}catch(e:any){showAppAlert("تعذر التحديث",errText(e));}finally{setBusy(false);}}}/>
      <Btn title="العودة إلى الرئيسية" secondary onPress={()=>setScreen("dashboard")}/>
    </ScrollView>}
    <Modal visible={!!actionDialog} transparent animationType="fade" statusBarTranslucent onRequestClose={()=>setActionDialog(null)}>
      <View style={s.dialogBackdrop}><View style={s.actionDialogCard}>
        <View style={[s.actionDialogIcon,{backgroundColor:actionDialog?.kind==="success"||actionDialog?.tone==="success"?"#EAF7EF":actionDialog?.tone==="error"?"#FDEBEC":"#FFF1F2"}]}>
          <Ionicons name={actionDialog?.kind==="success"||actionDialog?.tone==="success"?"checkmark-circle":actionDialog?.tone==="error"?"close-circle":actionDialog?.tone==="info"?"information-circle":"alert-circle"} size={38} color={actionDialog?.kind==="success"||actionDialog?.tone==="success"?C.success:actionDialog?.tone==="error"?C.primary:C.dark}/>
        </View>
        <Text style={s.actionDialogTitle}>{actionDialog?.title||"تنبيه"}</Text>
        <Text style={s.actionDialogMessage}>{actionDialog?.message||""}</Text>
        {actionDialog?.kind==="alert" ? <View style={[s.actionDialogActions,{flexWrap:"wrap"}]}>
          {(actionDialog?.buttons||[{text:"موافق"}]).map((button:any,index:number)=>{
            const cancel=button?.style==="cancel", destructive=button?.style==="destructive";
            return <Pressable key={`${String(button?.text||"action")}-${index}`} style={[s.actionDialogPrimary,{flex:1,minWidth:"42%",backgroundColor:cancel?"#FFFFFF":destructive?"#A71922":C.primary,borderWidth:cancel?1:0,borderColor:C.border}]} onPress={()=>{const fn=button?.onPress;setActionDialog(null);if(typeof fn==="function")fn();}}>
              <Text style={[s.actionDialogPrimaryText,{color:cancel?C.text:"#FFFFFF"}]}>{button?.text||"موافق"}</Text>
            </Pressable>;
          })}
        </View> : <View style={s.actionDialogActions}>
          {actionDialog?.kind==="confirm"&&<Pressable style={s.actionDialogCancel} onPress={()=>setActionDialog(null)}><Text style={s.actionDialogCancelText}>إلغاء</Text></Pressable>}
          <Pressable style={s.actionDialogPrimary} onPress={()=>{const fn=actionDialog?.onConfirm;const success=actionDialog?.kind==="success";setActionDialog(null);if(fn)fn();else if(success&&actionDialog?.button==="متابعة الطلبات")setScreen("employeeRequestsHub");}}><Text style={s.actionDialogPrimaryText}>{actionDialog?.button||"موافق"}</Text></Pressable>
        </View>}
      </View></View>
    </Modal>
    <Modal visible={requestHubFilterOpen} transparent animationType="slide" statusBarTranslucent onRequestClose={()=>setRequestHubFilterOpen(false)}>
      <View style={s.sheetRoot}><Pressable style={s.sheetBackdrop} onPress={()=>setRequestHubFilterOpen(false)}/><View style={s.sheetPanel}>
        <View style={s.sheetHandle}/><View style={s.sheetHeader}><Pressable onPress={()=>setRequestHubFilterOpen(false)} style={s.sheetClose}><Ionicons name="close" size={22} color={C.text}/></Pressable><Text style={s.sheetTitle}>تصفية وفرز الطلبات</Text><View style={{width:38}}/></View>
        <ScrollView style={{maxHeight:520}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={s.label}>الحالة</Text>
          <View style={s.sortChoices}>{[{value:"ALL",label:"الكل"},{value:"REVIEW",label:"قيد الاعتماد"},{value:"APPROVED",label:"معتمد"},{value:"REJECTED",label:"مرفوض"}].map(o=><Pressable key={o.value} onPress={()=>setRequestHubStatus(o.value)} style={[s.sortChoice,requestHubStatus===o.value&&s.sortChoiceActive]}><Text style={[s.sortChoiceText,requestHubStatus===o.value&&s.sortChoiceTextActive]}>{o.label}</Text></Pressable>)}</View>
          <PickerField label="القسم" placeholder="كل الأقسام" values={[{value:"ALL",label:"كل الأقسام"},...requestHubDepartmentOptions.map((v:string)=>({value:v,label:v}))]} value={requestHubDepartment} onChange={setRequestHubDepartment} searchable={requestHubDepartmentOptions.length>5}/>
          <PickerField label="الوجهة" placeholder="كل الوجهات" values={[{value:"ALL",label:"كل الوجهات"},...requestHubDestinationOptions.map((v:string)=>({value:v,label:v}))]} value={requestHubDestination} onChange={setRequestHubDestination} searchable={requestHubDestinationOptions.length>5}/>
          <PickerField label="نوع الطلب / الخدمة" placeholder="كل الأنواع" values={[{value:"ALL",label:"كل الأنواع"},...requestHubServiceOptions.map((v:string)=>({value:v,label:v}))]} value={requestHubServiceType} onChange={setRequestHubServiceType} searchable={requestHubServiceOptions.length>5}/>
          <DatePickerField label="من تاريخ" value={requestHubFrom} onChange={setRequestHubFrom} rangeStart={requestHubFrom} rangeEnd={requestHubTo}/><DatePickerField label="إلى تاريخ" value={requestHubTo} onChange={setRequestHubTo} rangeStart={requestHubFrom} rangeEnd={requestHubTo}/>
          <Text style={s.label}>ترتيب النتائج</Text>
          <View style={s.sortChoices}>{[{value:"NEWEST",label:"الأحدث أولاً"},{value:"OLDEST",label:"الأقدم أولاً"},{value:"STATUS",label:"حسب الحالة"}].map(o=><Pressable key={o.value} onPress={()=>setRequestHubSort(o.value)} style={[s.sortChoice,requestHubSort===o.value&&s.sortChoiceActive]}><Text style={[s.sortChoiceText,requestHubSort===o.value&&s.sortChoiceTextActive]}>{o.label}</Text></Pressable>)}</View>
        </ScrollView>
        <View style={s.filterFooter}><Pressable style={s.resetFilterButton} onPress={()=>{setRequestHubSearch("");setRequestHubStatus("ALL");setRequestHubFrom("");setRequestHubTo("");setRequestHubSort("NEWEST");setRequestHubDepartment("ALL");setRequestHubDestination("ALL");setRequestHubServiceType("ALL");}}><Text style={s.resetFilterText}>إعادة تعيين</Text></Pressable><Pressable style={s.applyFilterButton} onPress={()=>setRequestHubFilterOpen(false)}><Text style={s.applyFilterText}>تطبيق التصفية ({requestHubFiltered.length})</Text></Pressable></View>
      </View></View>
    </Modal>
    {screen!=="login" && screen!=="survey" && screen!=="result" && <BottomNav current={screen} onHome={()=>setScreen("dashboard")} onNotifications={()=>setScreen("notifications")} onSettings={()=>setScreen("settings")}/>}
    {busy && <View pointerEvents="none" style={s.loading}><ActivityIndicator color={C.primary}/></View>}
  </SafeAreaView>;
}

function RequestActionButton({title,onPress,kind,disabled=false}:{title:string;onPress:()=>void;kind:"approve"|"reject"|"print";disabled?:boolean}){
  const kindStyle=kind==="approve"?s.requestActionApprove:kind==="reject"?s.requestActionReject:s.requestActionPrint;
  return <Pressable onPress={onPress} disabled={disabled} style={[s.requestAction,kindStyle,disabled&&{opacity:.5}]}>
    <Text style={s.requestActionText}>{title}</Text>
  </Pressable>;
}

function MainSectionCard({icon,title,badge,text,onPress}:{icon:any;title:string;badge?:number;text:string;onPress:()=>void}){return <Pressable onPress={onPress} style={s.mainSectionCard}><View style={s.mainSectionIcon}><Ionicons name={icon} size={29} color="#FFFFFF"/>{Number(badge||0)>0&&<View style={s.badge}><Text style={s.badgeText}>{Number(badge)>99?"99+":String(badge)}</Text></View>}</View><View style={s.mainSectionContent}><Text style={s.mainSectionTitle}>{title}</Text><Text style={s.mainSectionText}>{text}</Text></View><View style={s.mainSectionArrow}><Text style={s.chevronSymbol}>‹</Text></View></Pressable>}

function ModuleIcon({name}:{name:any}){return <View style={s.moduleIcon}><Ionicons name={name} size={25} color={C.primary}/></View>;}

function BottomNav({current,onHome,onNotifications,onSettings}:{current:string;onHome:()=>void;onNotifications:()=>void;onSettings:()=>void}){
  const item=(name:any,label:string,active:boolean,onPress:()=>void)=><Pressable onPress={onPress} style={s.navItem}>
    <Ionicons name={name} size={25} color={active?C.primary:"#9A9A9A"}/>
    <Text style={[s.navLabel,active&&s.navLabelActive]}>{label}</Text>
  </Pressable>;
  return <View style={s.bottomNav}>
    {item("information-circle-outline","عنا YCPD",false,()=>showAppAlert("عن YCPD","الشركة اليمنية لصناعة الطلاء ومشتقاته المحدودة"))}
    {item("notifications-outline","إشعارات",current==="notifications",onNotifications)}
    {item("home-outline","الرئيسية",current==="dashboard",onHome)}
    {item("share-social-outline","تابعنا",false,()=>showAppAlert("تابعنا","سيتم إضافة روابط حسابات الشركة عند تزويدنا بها."))}
    {item("settings-outline","الإعدادات",current==="settings",onSettings)}
  </View>;
}

function html(v:any){return String(v??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c] as string));}
function Field(p:any){return <View style={s.field}><Text style={s.label}>{p.label}</Text><TextInput {...p} style={s.input} placeholderTextColor="#9AA3AD" textAlign="right" autoCapitalize="none"/></View>;}
function Choices({label,values,value,onChange}:{label:string;values:string[];value:string;onChange:(v:string)=>void}){return <PickerField label={label} placeholder={`اختر ${label}`} values={values.map(v=>({value:v,label:v}))} value={value} onChange={onChange} searchable={values.length>6}/>;}
function DatePickerField({label,value,onChange,includeTime=false,rangeStart,rangeEnd}:{label:string;value:string;onChange:(v:string)=>void;includeTime?:boolean;rangeStart?:string;rangeEnd?:string}){
  const parse=(v:string)=>{const raw=String(v||"").trim();const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})/);const local=raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);let d:Date;if(iso)d=new Date(Number(iso[1]),Number(iso[2])-1,Number(iso[3]));else if(local)d=new Date(Number(local[3]),Number(local[2])-1,Number(local[1]));else d=new Date(raw);return Number.isNaN(d.getTime())?new Date():d;};
  const [visible,setVisible]=useState(false);const [month,setMonth]=useState(()=>{const d=parse(value);return new Date(d.getFullYear(),d.getMonth(),1);});const [selected,setSelected]=useState(()=>parse(value));const [hour,setHour]=useState("09");const [minute,setMinute]=useState("00");
  const monthNames=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  const first=new Date(month.getFullYear(),month.getMonth(),1).getDay();const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();const cells=Array.from({length:Math.ceil((first+days)/7)*7},(_,i)=>{const n=i-first+1;return n>0&&n<=days?n:null;});
  const same=(n:number)=>selected.getFullYear()===month.getFullYear()&&selected.getMonth()===month.getMonth()&&selected.getDate()===n;
  const rangeBounds=(()=>{const a=rangeStart?parse(rangeStart).setHours(0,0,0,0):0;const b=rangeEnd?parse(rangeEnd).setHours(0,0,0,0):0;return a&&b?[Math.min(a,b),Math.max(a,b)]:null;})();
  const inRange=(n:number)=>{if(!rangeBounds)return false;const d=new Date(month.getFullYear(),month.getMonth(),n).getTime();return d>=rangeBounds[0]&&d<=rangeBounds[1];};
  const commit=()=>{const h=Math.min(23,Math.max(0,Number(hour)||0)),mi=Math.min(59,Math.max(0,Number(minute)||0));const d=String(selected.getDate()).padStart(2,"0"),m=String(selected.getMonth()+1).padStart(2,"0");onChange(`${d}/${m}/${selected.getFullYear()}${includeTime?` ${String(h).padStart(2,"0")}:${String(mi).padStart(2,"0")}`:""}`);setVisible(false);};
  return <View style={s.field}><Text style={s.label}>{label}</Text><Pressable onPress={()=>{const d=parse(value);setSelected(d);setMonth(new Date(d.getFullYear(),d.getMonth(),1));setVisible(true);}} style={s.pickerInput}><Ionicons name="calendar-outline" size={19} color={C.dark}/><Text style={[s.pickerValue,!value&&s.pickerPlaceholder]}>{value||"اختر التاريخ"}</Text></Pressable>
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={()=>setVisible(false)}><View style={s.sheetRoot}><Pressable style={s.sheetBackdrop} onPress={()=>setVisible(false)}/><View style={s.sheetPanel}><View style={s.sheetHandle}/><View style={s.sheetHeader}><Pressable onPress={()=>setVisible(false)} style={s.sheetClose}><Ionicons name="close" size={22} color={C.text}/></Pressable><Text style={s.sheetTitle}>اختر {label}</Text><View style={{width:38}}/></View>
      <View style={s.calendarHeader}><Pressable style={s.calendarNav} onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><Ionicons name="chevron-forward" size={20} color={C.primary}/></Pressable><Text style={s.calendarMonth}>{monthNames[month.getMonth()]} {month.getFullYear()}</Text><Pressable style={s.calendarNav} onPress={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><Ionicons name="chevron-back" size={20} color={C.primary}/></Pressable></View>
      <View style={s.calendarGrid}>{["أح","إث","ث","أر","خ","ج","س"].map((x,i)=><Text key={i} style={s.calendarWeek}>{x}</Text>)}{cells.map((n,i)=>n===null?<View key={`e${i}`} style={s.calendarCell}/>:<Pressable key={i} onPress={()=>setSelected(new Date(month.getFullYear(),month.getMonth(),n))} style={[s.calendarCell,s.calendarDay,inRange(n)&&s.calendarDayInRange,same(n)&&s.calendarDayActive]}><Text style={[s.calendarDayText,same(n)&&s.calendarDayTextActive]}>{n}</Text></Pressable>)}</View>
      {includeTime&&<View style={s.timeRow}><Text style={s.label}>الوقت</Text><TextInput value={hour} onChangeText={v=>setHour(v.replace(/\D/g,"").slice(0,2))} keyboardType="numeric" placeholder="09" style={[s.input,{width:65,minHeight:42}]}/><Text>:</Text><TextInput value={minute} onChangeText={v=>setMinute(v.replace(/\D/g,"").slice(0,2))} keyboardType="numeric" placeholder="00" style={[s.input,{width:65,minHeight:42}]}/></View>}
      <Btn title="تأكيد الاختيار" onPress={commit}/></View></View></Modal></View>;
}

function PickerField({label,placeholder,values,value,onChange,searchable=true}:{label:string;placeholder:string;values:{value:string;label:string;description?:string}[];value:string;onChange:(v:string)=>void;searchable?:boolean}){
  const [visible,setVisible]=useState(false);const [query,setQuery]=useState("");
  const selected=values.find(x=>String(x.value)===String(value));
  const filtered=values.filter(x=>`${x.label} ${x.description||""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <View style={s.field}><Text style={s.label}>{label}</Text><Pressable accessibilityRole="button" onPress={()=>{setQuery("");setVisible(true);}} style={s.pickerInput}><Ionicons name="chevron-down" size={19} color={C.dark}/><Text numberOfLines={1} style={[s.pickerValue,!selected&&s.pickerPlaceholder]}>{selected?.label||placeholder}</Text></Pressable>
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={()=>setVisible(false)}><View style={s.sheetRoot}><Pressable style={s.sheetBackdrop} onPress={()=>setVisible(false)}/><View style={s.sheetPanel}><View style={s.sheetHandle}/><View style={s.sheetHeader}><Pressable onPress={()=>setVisible(false)} style={s.sheetClose}><Ionicons name="close" size={22} color={C.text}/></Pressable><Text style={s.sheetTitle}>{placeholder}</Text><View style={{width:38}}/></View>
      {searchable&&<View style={s.sheetSearchWrap}><Ionicons name="search-outline" size={19} color={C.muted}/><TextInput value={query} onChangeText={setQuery} placeholder={`ابحث ${label}...`} placeholderTextColor="#8A8F96" textAlign="right" style={s.sheetSearch}/></View>}
      <ScrollView style={s.sheetOptions} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>{filtered.map(item=>{const active=String(item.value)===String(value);return <Pressable key={item.value} onPress={()=>{onChange(item.value);setVisible(false);}} style={[s.sheetOption,active&&s.sheetOptionActive]}><View style={{flex:1}}><Text style={[s.sheetOptionText,active&&{color:C.dark,fontWeight:"900"}]}>{item.label}</Text>{!!item.description&&<Text style={s.sheetOptionDescription}>{item.description}</Text>}</View>{active&&<Ionicons name="checkmark-circle" size={21} color={C.primary}/>}</Pressable>;})}{!filtered.length&&<Text style={s.empty}>لا توجد خيارات مطابقة.</Text>}</ScrollView>
    </View></View></Modal></View>;
}
function Btn({title,onPress,secondary=false,disabled=false}:{title:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){return <Pressable onPress={onPress} disabled={disabled} style={[s.btn,secondary&&s.btn2,disabled&&{opacity:.5}]}><Text style={[s.btnText,secondary&&s.btnText2]}>{title}</Text></Pressable>;}
function Score({title,v,total=false}:{title:string;v:number;total?:boolean}){return <View style={[s.score,total&&s.total]}><Text style={s.scoreTitle}>{title}</Text><Text style={s.scoreVal}>{Number(v||0).toFixed(2)} / 5</Text></View>;}
function Metric({title,value}:{title:string;value:string}){return <View style={s.metric}><Text style={s.metricValue}>{value}</Text><Text style={s.metricTitle}>{title}</Text></View>;}
function AverageBar({title,value}:{title:string;value:number}){const v=Math.max(0,Math.min(5,Number(value)||0));return <View style={s.barWrap}><View style={s.barHead}><Text style={s.barTitle}>{title}</Text><Text style={s.barValue}>{v.toFixed(2)} / 5</Text></View><View style={s.barTrack}><View style={[s.barFill,{width:`${v*20}%`}]}/></View></View>;}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#FFFFFF"},container:{padding:0,paddingBottom:40,backgroundColor:"#FFFFFF"},hero:{backgroundColor:"#ECECEC",borderRadius:0,padding:20,marginBottom:14,borderBottomWidth:1,borderBottomColor:"#E0E0E0"},heroTitle:{color:C.text,fontSize:23,fontWeight:"900",textAlign:"right"},heroSub:{color:C.primary,fontSize:13,textAlign:"right",marginTop:7,lineHeight:21,fontWeight:"700"},
 card:{backgroundColor:"#F0F0F0",borderRadius:20,padding:18,marginHorizontal:14,marginBottom:14,borderWidth:0,shadowColor:"#000",shadowOpacity:.07,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:3},grievanceSplit:{flexDirection:"row-reverse",gap:12,alignItems:"stretch"},grievancePanel:{flex:1,minHeight:210,borderWidth:1,borderColor:C.border,borderRadius:14,padding:14,backgroundColor:C.bg,alignItems:"flex-end",justifyContent:"flex-start"},grievancePanelTitle:{fontSize:17,fontWeight:"900",color:C.dark,textAlign:"right",marginTop:9},grievancePanelText:{fontSize:11,color:C.muted,textAlign:"right",lineHeight:19,marginTop:6,marginBottom:8},grievanceChoiceRow:{flexDirection:"row-reverse",gap:10},grievanceChoice:{flex:1,minHeight:150,borderWidth:1,borderColor:C.border,borderRadius:14,padding:14,backgroundColor:C.bg,alignItems:"flex-end"},grievanceChoiceTitle:{fontSize:15,fontWeight:"900",color:C.dark,textAlign:"right",marginTop:8},screenTopBar:{height:62,flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",backgroundColor:"#fff",borderBottomWidth:1,borderBottomColor:"#E6E8EB",marginBottom:0,paddingHorizontal:14},backCircle:{width:42,height:42,alignItems:"center",justifyContent:"center"},screenTopTitle:{flex:1,fontSize:22,fontWeight:"900",color:C.text,textAlign:"center"},moduleTabs:{height:58,backgroundColor:"#fff",flexDirection:"row-reverse",borderBottomWidth:1,borderBottomColor:"#E4E6E9",marginBottom:14},moduleTab:{flex:1,alignItems:"center",justifyContent:"center",borderBottomWidth:3,borderBottomColor:"transparent"},moduleTabActive:{borderBottomColor:C.primary},moduleTabText:{fontSize:15,fontWeight:"800",color:C.text},moduleTabTextActive:{color:C.primary},grievanceDashboard:{flexDirection:"row-reverse",gap:12,marginBottom:15},grievanceMainCard:{flex:1,minHeight:225,backgroundColor:"#fff",borderRadius:18,padding:15,borderWidth:1,borderColor:"#E5E7EA",alignItems:"flex-end",justifyContent:"flex-start"},grievanceReportCard:{backgroundColor:"#F8F8F8"},grievanceMainIcon:{width:58,height:58,borderRadius:29,backgroundColor:"#F0F1F3",alignItems:"center",justifyContent:"center",marginBottom:11},grievanceMainTitle:{fontSize:18,fontWeight:"900",color:C.text,textAlign:"right"},grievanceMainText:{fontSize:11,color:C.muted,textAlign:"right",lineHeight:19,marginTop:6,marginBottom:12},grievanceAction:{marginTop:"auto",width:"100%",minHeight:42,borderRadius:10,backgroundColor:C.primary,flexDirection:"row-reverse",alignItems:"center",justifyContent:"center",gap:5},grievanceActionText:{color:"#fff",fontSize:12,fontWeight:"900"},reportCount:{marginTop:"auto",width:"100%",paddingTop:10,borderTopWidth:1,borderTopColor:"#E1E4E7",flexDirection:"row-reverse",alignItems:"center",gap:8},reportCountNumber:{fontSize:24,fontWeight:"900",color:C.primary},reportCountLabel:{fontSize:12,color:C.muted,fontWeight:"700"},sectionHeaderRow:{flexDirection:"row-reverse",alignItems:"center",gap:10},sectionHeaderLine:{flex:1,height:1,backgroundColor:"#E5E7EA"},grievanceReportItem:{backgroundColor:"#F8F8F8",borderRadius:16,padding:15,marginTop:11,borderWidth:1,borderColor:"#E4E6E9"},grievanceReportItemActive:{borderColor:C.primary,backgroundColor:C.pale},reportTopRow:{flexDirection:"row-reverse",alignItems:"flex-start",gap:10},reportTitleBlock:{flex:1},reportItemTitle:{fontSize:16,fontWeight:"900",color:C.text,textAlign:"right"},statusPill:{paddingHorizontal:12,paddingVertical:7,borderRadius:20},statusPillText:{fontSize:11,fontWeight:"900"},routeBox:{marginTop:12,padding:11,borderRadius:11,backgroundColor:"#fff",borderWidth:1,borderColor:"#ECEDEF"},routeLabel:{fontSize:12,fontWeight:"900",color:C.dark,textAlign:"right",marginBottom:8},routeText:{fontSize:11,color:C.muted,textAlign:"right",lineHeight:20},stageRow:{flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",paddingVertical:6,borderBottomWidth:1,borderBottomColor:"#F1F3F5"},stageTitle:{fontSize:13,fontWeight:"800",color:C.text,textAlign:"right"},stageBadge:{paddingHorizontal:10,paddingVertical:4,borderRadius:12},stageBadgeText:{fontSize:11,fontWeight:"900"},reportBottomRow:{marginTop:10,flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between"},emptyPanel:{alignItems:"center",paddingVertical:24},formHeading:{flexDirection:"row-reverse",alignItems:"center",gap:12,marginBottom:8},formHeadingIcon:{width:52,height:52,borderRadius:26,backgroundColor:"#F0F1F3",alignItems:"center",justifyContent:"center"},choiceLargeRow:{flexDirection:"row-reverse",gap:12,marginTop:8},choiceLarge:{flex:1,minHeight:175,borderWidth:1,borderColor:"#D9DDE2",borderRadius:16,padding:14,backgroundColor:"#F8F8F8",alignItems:"flex-end"},choiceIcon:{width:50,height:50,borderRadius:25,backgroundColor:"#fff",alignItems:"center",justifyContent:"center",marginBottom:10},choiceLargeTitle:{fontSize:16,fontWeight:"900",color:C.text,textAlign:"right"},choiceLargeText:{fontSize:11,color:C.muted,textAlign:"right",lineHeight:18,marginTop:5},selectedTypeBanner:{flexDirection:"row-reverse",alignItems:"center",gap:8,backgroundColor:C.pale,borderWidth:1,borderColor:"#F0D7D8",borderRadius:12,padding:11,marginBottom:12},selectedTypeText:{flex:1,fontSize:13,fontWeight:"900",color:C.dark,textAlign:"right"},changeType:{fontSize:11,fontWeight:"900",color:C.primary},homeTopBar:{backgroundColor:"#FFFFFF",paddingHorizontal:20,paddingVertical:11,borderBottomWidth:1,borderBottomColor:"#EEEEEE",alignItems:"center",justifyContent:"center"},homeTopTitle:{fontSize:22,fontWeight:"900",color:C.text,textAlign:"center"},homeHeader:{backgroundColor:C.primary,paddingHorizontal:24,paddingTop:25,paddingBottom:28,borderBottomWidth:0,borderBottomColor:C.primary,alignItems:"flex-end",minHeight:142,justifyContent:"center"},homeGreeting:{fontSize:23,fontWeight:"900",color:"#FFFFFF",textAlign:"right"},homeUserName:{fontSize:20,fontWeight:"800",color:"#FFFFFF",textAlign:"right",marginTop:5},welcomeMini:{backgroundColor:"#fff",paddingHorizontal:18,paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#E4E6E9",alignItems:"flex-end"},welcomeMiniTitle:{fontSize:16,fontWeight:"800",color:C.text,textAlign:"right"},welcomeMiniSub:{fontSize:12,color:C.muted,textAlign:"right",marginTop:2},homeList:{paddingHorizontal:18,paddingTop:16},managerShortcut:{paddingHorizontal:18},mainGrid:{flexDirection:"column",marginTop:10},mainSectionCard:{width:"100%",minHeight:96,backgroundColor:"#F0F0F0",borderWidth:0,borderRadius:19,padding:15,marginBottom:13,flexDirection:"row",alignItems:"center",gap:12,shadowColor:"#000",shadowOpacity:.045,shadowRadius:6,shadowOffset:{width:0,height:2},elevation:2},mainSectionIcon:{width:58,height:58,borderRadius:29,backgroundColor:C.primary,alignItems:"center",justifyContent:"center",position:"relative"},badge:{position:"absolute",top:-5,right:-5,minWidth:22,height:22,paddingHorizontal:5,borderRadius:11,backgroundColor:C.primary,alignItems:"center",justifyContent:"center",borderWidth:2,borderColor:"#fff"},badgeText:{color:"#fff",fontSize:10,fontWeight:"900"},mainSectionContent:{flex:1},mainSectionTitle:{fontSize:17,fontWeight:"900",color:C.text,textAlign:"right"},mainSectionText:{fontSize:10,color:C.muted,textAlign:"right",lineHeight:17,marginTop:4},mainSectionArrow:{width:36,height:36,borderRadius:18,borderWidth:1.5,borderColor:"#E7B8BC",alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},chevronSymbol:{fontSize:22,lineHeight:24,fontWeight:"900",color:C.primary},requestHubTabs:{backgroundColor:"#fff",paddingVertical:8,paddingHorizontal:10,flexDirection:"row-reverse",flexWrap:"wrap",borderBottomWidth:1,borderBottomColor:"#E4E6E9"},requestHubTab:{width:"33.33%",paddingVertical:13,alignItems:"center",borderBottomWidth:3,borderBottomColor:"transparent"},requestHubTabActive:{borderBottomColor:C.primary},requestHubTabText:{fontSize:12,fontWeight:"800",color:C.muted},requestHubTabTextActive:{color:C.primary,fontWeight:"900"},statusFilterRow:{backgroundColor:"#fff",padding:10,flexDirection:"row-reverse",flexWrap:"wrap",gap:7,borderBottomWidth:1,borderBottomColor:"#E4E6E9",marginBottom:8},statusFilter:{borderWidth:1,borderColor:C.border,borderRadius:18,paddingHorizontal:11,paddingVertical:8,backgroundColor:"#fff"},statusFilterActive:{backgroundColor:C.primary,borderColor:C.primary},statusFilterText:{fontSize:10,fontWeight:"800",color:C.muted},statusFilterTextActive:{color:"#fff"},requestHubCard:{backgroundColor:"#EEEEEE",borderRadius:18,padding:15,marginTop:12,borderWidth:0,shadowColor:"#000",shadowOpacity:.05,shadowRadius:6,elevation:2},requestAction:{minWidth:92,paddingHorizontal:15,paddingVertical:11,borderRadius:10,alignItems:"center",justifyContent:"center",marginTop:5},requestActionApprove:{backgroundColor:"#18864B"},requestActionReject:{backgroundColor:"#C0272D"},requestActionPrint:{backgroundColor:"#526579"},requestActionText:{color:"#FFFFFF",fontSize:12,fontWeight:"900"},requestHubTop:{flexDirection:"row-reverse",alignItems:"flex-start",gap:10,marginBottom:8},requestHubTitle:{fontSize:16,fontWeight:"900",color:C.text,textAlign:"right"},roleTabs:{flexDirection:"row-reverse",backgroundColor:"#fff",borderRadius:0,padding:0,marginBottom:15,borderBottomWidth:1,borderBottomColor:"#D9D9D9"},roleTab:{flex:1,paddingVertical:13,borderRadius:0,alignItems:"center",borderBottomWidth:3,borderBottomColor:"transparent"},roleTabActive:{backgroundColor:"#fff",borderBottomColor:C.primary},roleTabText:{fontSize:15,color:C.text,fontWeight:"800"},roleTabTextActive:{color:C.primary,fontWeight:"900"},managerHint:{backgroundColor:C.pale,borderRadius:12,padding:13,marginTop:10},title:{fontSize:21,fontWeight:"800",color:C.text,textAlign:"right"},sub:{fontSize:12,color:C.muted,textAlign:"right",marginTop:5,marginBottom:12,lineHeight:20},body:{fontSize:15,color:C.text,textAlign:"right",lineHeight:25,marginVertical:12},field:{marginBottom:14},label:{fontSize:14,fontWeight:"800",color:C.text,textAlign:"right",marginBottom:7},input:{borderWidth:1,borderColor:"#E5E5E5",borderRadius:17,backgroundColor:"#EEEEEE",paddingHorizontal:16,paddingVertical:13,fontSize:15,color:C.text,minHeight:56},readonly:{marginBottom:13,alignItems:"flex-end"},readonlyText:{fontSize:15,color:C.dark,fontWeight:"700"},chips:{flexDirection:"row",flexWrap:"wrap",justifyContent:"flex-end",gap:7},chip:{borderWidth:1,borderColor:C.border,borderRadius:9,padding:9,backgroundColor:"#fff"},chipActive:{backgroundColor:C.primary,borderColor:C.primary},chipText:{fontSize:12,color:C.text},white:{color:"#fff"},btn:{backgroundColor:C.primary,borderRadius:16,paddingVertical:15,paddingHorizontal:18,alignItems:"center",marginTop:10,shadowColor:C.primary,shadowOpacity:.18,shadowRadius:7,shadowOffset:{width:0,height:3},elevation:3},btnText:{color:"#fff",fontWeight:"900",fontSize:15},btn2:{backgroundColor:"#fff",borderWidth:1.5,borderColor:C.primary,shadowOpacity:0,elevation:0},btnText2:{color:C.primary},moduleHead:{flexDirection:"row",alignItems:"center",gap:10,marginBottom:10},moduleIcon:{width:52,height:52,borderRadius:26,backgroundColor:"#E7E7E7",alignItems:"center",justifyContent:"center"},surveyCard:{width:"100%",borderWidth:0,backgroundColor:"#EEEEEE",borderRadius:19,padding:18,marginTop:12,shadowColor:"#000",shadowOpacity:.06,shadowRadius:7,elevation:2},surveyTitle:{fontSize:16,fontWeight:"800",color:C.dark,textAlign:"right"},status:{fontSize:12,color:C.muted,textAlign:"right"},progress:{height:8,backgroundColor:"#E4E8ED",borderRadius:8,overflow:"hidden",marginTop:8},fill:{height:"100%",backgroundColor:C.primary},domain:{fontSize:17,fontWeight:"800",color:C.dark,textAlign:"right",marginVertical:10},qcard:{backgroundColor:"#F1F1F1",borderRadius:18,padding:16,marginBottom:12,borderWidth:0,shadowColor:"#000",shadowOpacity:.06,shadowRadius:7,elevation:2},qno:{fontSize:12,fontWeight:"800",color:C.primary,textAlign:"right",marginBottom:6},question:{fontSize:14,fontWeight:"700",color:C.text,textAlign:"right",lineHeight:23,marginBottom:11},scale:{flexDirection:"row",flexWrap:"wrap",justifyContent:"flex-end",gap:6},scaleItem:{width:57,minHeight:60,borderWidth:1,borderColor:C.border,borderRadius:8,padding:5,alignItems:"center",justifyContent:"center"},active:{backgroundColor:C.primary,borderColor:C.primary},val:{fontSize:16,fontWeight:"800",color:C.dark},lbl:{fontSize:9,color:C.muted,textAlign:"center",marginTop:3},done:{alignSelf:"center",width:62,height:62,borderRadius:31,backgroundColor:"#E8F6EE",color:C.success,fontSize:42,fontWeight:"800",textAlign:"center",lineHeight:60,marginBottom:12},score:{flexDirection:"row-reverse",justifyContent:"space-between",padding:12,borderBottomWidth:1,borderBottomColor:"#EDF0F3"},scoreTitle:{color:C.text,fontSize:13},scoreVal:{fontWeight:"800",color:C.dark},total:{backgroundColor:C.pale,borderBottomWidth:0,marginTop:5,borderRadius:8},sectionTitle:{fontSize:16,fontWeight:"800",color:C.dark,textAlign:"right",marginTop:20,marginBottom:10},barWrap:{marginBottom:12},barHead:{flexDirection:"row-reverse",justifyContent:"space-between",marginBottom:5},barTitle:{fontSize:12,color:C.text,fontWeight:"700"},barValue:{fontSize:12,color:C.dark,fontWeight:"800"},barTrack:{height:10,backgroundColor:"#E8EBEF",borderRadius:8,overflow:"hidden"},barFill:{height:"100%",backgroundColor:C.primary,borderRadius:8},metrics:{flexDirection:"row",gap:10},metric:{flex:1,backgroundColor:C.pale,padding:13,borderRadius:10,alignItems:"center",marginBottom:10},metricValue:{fontSize:21,fontWeight:"800",color:C.dark},metricTitle:{fontSize:11,color:C.muted,marginTop:5},toggle:{flexDirection:"row-reverse",justifyContent:"space-between",alignItems:"center",padding:12,backgroundColor:C.bg,borderRadius:9},toggleValue:{fontWeight:"800",color:C.dark},
  attachmentButton:{flexDirection:"row",alignItems:"center",gap:8,borderWidth:1,borderColor:C.border,borderRadius:12,paddingVertical:12,paddingHorizontal:14,marginTop:8,backgroundColor:"#FFFFFF"},
  attachmentButtonText:{color:C.primary,fontWeight:"800",fontSize:14},
  attachmentPreview:{marginTop:7,padding:10,borderRadius:10,backgroundColor:C.pale,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},exportRow:{flexDirection:"row-reverse",gap:8,marginBottom:12},exportBtn:{flex:1,padding:12,backgroundColor:C.pale,borderRadius:9,alignItems:"center"},exportText:{fontSize:12,fontWeight:"800",color:C.dark},responseCard:{borderWidth:0,backgroundColor:"#EEEEEE",borderRadius:18,padding:15,marginTop:11,shadowColor:"#000",shadowOpacity:.05,shadowRadius:7,shadowOffset:{width:0,height:2},elevation:2},responseTitle:{fontWeight:"800",color:C.dark,textAlign:"right"},smallMuted:{fontSize:10,color:C.muted,textAlign:"right"},answerList:{borderTopWidth:1,borderTopColor:C.border,marginTop:10,paddingTop:7},answerLine:{paddingVertical:7,borderBottomWidth:1,borderBottomColor:"#F0F1F3"},answerText:{fontSize:12,color:C.text,textAlign:"right",lineHeight:19},answerValue:{fontSize:12,color:C.dark,fontWeight:"800",textAlign:"left",marginTop:3},empty:{textAlign:"center",color:C.muted,padding:15},selectedPanel:{marginTop:14,padding:12,borderRadius:10,backgroundColor:C.bg},dropdownButton:{minHeight:54,borderWidth:1,borderColor:"#E0E0E0",borderRadius:15,backgroundColor:"#F1F1F1",padding:14,flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",marginBottom:9},dropdownButtonText:{fontSize:13,color:C.text,textAlign:"right",flex:1},dropdownArrow:{color:C.dark,fontWeight:"800",marginLeft:8},dropdownPanel:{borderWidth:1,borderColor:C.border,borderRadius:10,padding:9,backgroundColor:"#FAFBFC",marginBottom:10},dropdownList:{maxHeight:230,marginTop:6},dropdownOption:{paddingVertical:11,paddingHorizontal:8,borderBottomWidth:1,borderBottomColor:"#E9EDF1"},dropdownOptionActive:{backgroundColor:C.pale},dropdownOptionText:{fontSize:13,color:C.text,textAlign:"right"},bulkActions:{marginTop:12,marginBottom:8},bulkActionButtons:{flexDirection:"row-reverse",flexWrap:"wrap",gap:7,marginTop:8},smallAction:{borderWidth:1,borderColor:C.border,borderRadius:8,paddingVertical:7,paddingHorizontal:9,backgroundColor:"#fff"},smallActionText:{fontSize:11,color:C.dark,fontWeight:"700"},bulkEmployeeList:{maxHeight:300,borderWidth:1,borderColor:C.border,borderRadius:10,paddingHorizontal:8,marginTop:5},bulkEmployeeRow:{flexDirection:"row-reverse",alignItems:"center",gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#EDF0F3"},checkboxBox:{width:23,height:23,borderRadius:5,borderWidth:1,borderColor:C.border,alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},checkboxBoxActive:{backgroundColor:C.primary,borderColor:C.primary},checkboxMark:{color:"#fff",fontWeight:"900"},loading:{position:"absolute",top:8,right:8,backgroundColor:"#fff",padding:7,borderRadius:20},bottomNav:{position:"absolute",left:0,right:0,bottom:0,height:82,backgroundColor:"#EEEEEE",borderTopWidth:1,borderTopColor:"#D8D8D8",flexDirection:"row-reverse",justifyContent:"space-around",alignItems:"center",paddingBottom:7,shadowColor:"#000",shadowOpacity:.09,shadowRadius:8,shadowOffset:{width:0,height:-2},elevation:10},navItem:{flex:1,alignItems:"center",justifyContent:"center"},navIcon:{width:42,height:42,borderRadius:21,alignItems:"center",justifyContent:"center",backgroundColor:"transparent"},navIconActive:{backgroundColor:"transparent"},navLabel:{fontSize:10,color:"#9A9A9A",fontWeight:"700",marginTop:3},navLabelActive:{color:C.primary,fontWeight:"900"},noticeRow:{flexDirection:"row-reverse",alignItems:"center",gap:12},noticeIcon:{width:50,height:50,borderRadius:25,backgroundColor:"#F1F3F5",alignItems:"center",justifyContent:"center"},profileHead:{flexDirection:"row-reverse",alignItems:"center",gap:12,marginBottom:10},profileIcon:{width:58,height:58,borderRadius:29,backgroundColor:"#F1F3F5",alignItems:"center",justifyContent:"center"},
  pickerInput:{minHeight:54,borderWidth:1,borderColor:"#D1D1D1",borderRadius:14,backgroundColor:"#FFFFFF",paddingHorizontal:15,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:10},pickerValue:{flex:1,textAlign:"right",fontSize:14,color:C.text,fontWeight:"700"},pickerPlaceholder:{color:"#858B93",fontWeight:"500"},
  sheetRoot:{flex:1,justifyContent:"flex-end"},sheetBackdrop:{...StyleSheet.absoluteFillObject,backgroundColor:"rgba(20,22,26,0.42)"},sheetPanel:{backgroundColor:"#FFFFFF",borderTopLeftRadius:22,borderTopRightRadius:22,paddingHorizontal:17,paddingTop:10,paddingBottom:Platform.OS==="ios"?30:18,maxHeight:"78%",borderWidth:1,borderColor:"#E0E0E0"},sheetHandle:{alignSelf:"center",width:42,height:5,borderRadius:5,backgroundColor:"#C9CDD2",marginBottom:13},sheetHeader:{flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",marginBottom:14},sheetTitle:{fontSize:18,fontWeight:"900",color:C.text,textAlign:"right",flex:1},sheetClose:{width:38,height:38,borderRadius:19,backgroundColor:"#F3F3F3",alignItems:"center",justifyContent:"center"},sheetSearchWrap:{minHeight:48,borderWidth:1,borderColor:"#DADDE1",borderRadius:12,backgroundColor:"#F8F8F8",flexDirection:"row-reverse",alignItems:"center",paddingHorizontal:12,marginBottom:8},sheetSearch:{flex:1,paddingVertical:9,paddingHorizontal:8,fontSize:14,color:C.text,textAlign:"right"},sheetOptions:{flexGrow:0,marginBottom:3},sheetOption:{minHeight:53,flexDirection:"row-reverse",alignItems:"center",justifyContent:"space-between",paddingHorizontal:10,paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#F0F0F0",borderRadius:10},sheetOptionActive:{backgroundColor:"#FFF2F3"},sheetOptionText:{fontSize:14,color:C.text,textAlign:"right",fontWeight:"600"},sheetOptionDescription:{fontSize:11,color:C.muted,textAlign:"right",marginTop:3},
  dialogBackdrop:{flex:1,backgroundColor:"rgba(15,18,22,0.48)",alignItems:"center",justifyContent:"center",padding:22},actionDialogCard:{width:"100%",backgroundColor:"#FFFFFF",borderRadius:18,padding:20,borderWidth:1,borderColor:"#E0E0E0",alignItems:"center",shadowColor:"#000",shadowOpacity:.16,shadowRadius:14,elevation:8},actionDialogIcon:{width:66,height:66,borderRadius:33,alignItems:"center",justifyContent:"center",marginBottom:12},actionDialogTitle:{fontSize:18,fontWeight:"900",color:C.text,textAlign:"center"},actionDialogMessage:{fontSize:14,color:C.muted,textAlign:"center",lineHeight:23,marginTop:8,marginBottom:16},actionDialogActions:{flexDirection:"row-reverse",gap:9,width:"100%"},actionDialogCancel:{flex:1,minHeight:46,borderRadius:12,borderWidth:1,borderColor:C.border,alignItems:"center",justifyContent:"center"},actionDialogCancelText:{color:C.text,fontWeight:"800"},actionDialogPrimary:{flex:1,minHeight:46,borderRadius:12,backgroundColor:C.primary,alignItems:"center",justifyContent:"center"},actionDialogPrimaryText:{color:"#FFFFFF",fontWeight:"900"},
  calendarHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:8},calendarNav:{width:38,height:38,borderRadius:19,backgroundColor:"#FFF2F3",alignItems:"center",justifyContent:"center"},calendarMonth:{fontSize:16,fontWeight:"900",color:C.text},calendarGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"flex-start"},calendarWeek:{width:"14.2857%",textAlign:"center",paddingVertical:9,color:C.muted,fontWeight:"800"},calendarCell:{width:"14.2857%",height:42,alignItems:"center",justifyContent:"center"},calendarDay:{borderRadius:21},calendarDayInRange:{backgroundColor:"#FCE3E5"},calendarDayActive:{backgroundColor:C.primary},calendarDayText:{color:C.text,fontWeight:"600"},calendarDayTextActive:{color:"#FFFFFF",fontWeight:"900"},timeRow:{flexDirection:"row-reverse",alignItems:"center",justifyContent:"center",gap:9,paddingTop:12},
  reportFilterGrid:{flexDirection:"row-reverse",gap:8},
  requestSearchRow:{flexDirection:"row-reverse",alignItems:"center",gap:9,marginHorizontal:15,marginTop:8,marginBottom:6},requestSearchBox:{flex:1,minHeight:48,borderWidth:1,borderColor:"#D1D1D1",borderRadius:13,backgroundColor:"#FFFFFF",flexDirection:"row-reverse",alignItems:"center",paddingHorizontal:11},requestSearchInput:{flex:1,paddingVertical:9,paddingHorizontal:7,color:C.text,fontSize:13},requestFilterButton:{minHeight:48,paddingHorizontal:14,borderRadius:13,backgroundColor:C.primary,flexDirection:"row-reverse",alignItems:"center",justifyContent:"center",gap:6},requestFilterButtonText:{color:"#FFFFFF",fontWeight:"900",fontSize:13},sortChoices:{flexDirection:"row-reverse",gap:7,marginBottom:12},sortChoice:{flex:1,paddingVertical:11,paddingHorizontal:5,borderWidth:1,borderColor:C.border,borderRadius:11,alignItems:"center"},sortChoiceActive:{backgroundColor:"#FFF1F2",borderColor:C.primary},sortChoiceText:{fontSize:11,color:C.text,fontWeight:"700"},sortChoiceTextActive:{color:C.primary,fontWeight:"900"},filterFooter:{flexDirection:"row-reverse",gap:9,marginTop:12},resetFilterButton:{flex:1,minHeight:48,borderWidth:1,borderColor:C.border,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:"#FFFFFF"},resetFilterText:{color:C.text,fontWeight:"800"},applyFilterButton:{flex:1.5,minHeight:48,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:C.primary},applyFilterText:{color:"#FFFFFF",fontWeight:"900"}
});
