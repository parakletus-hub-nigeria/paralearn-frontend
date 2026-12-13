"use client";

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import { getTenantInfo } from "@/reduxToolKit/user/userThunks";
import ProgressBar from "@/components/auth/progressBar";
import { Header } from "@/components/RMS/header";
import Step_One from "@/components/RMS/bulk_upload/step1";
import Step_Two from "@/components/RMS/bulk_upload/step2";
import Step_Three from "@/components/RMS/bulk_upload/step3";
import { validateUserRow } from "@/lib/validateRows";
import { useSearchParams } from "next/navigation";

type contentType = {
  email: string;
  firstName: string;
  lastName: string;
  roles: any;
  class: string;
  dateOfBirth: string;
  Gender: string;
  guardianContact: string;
  validationStatus?: boolean;
  errorMsg?: string;
};

export const BulkUploadPage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const { tenantInfo } = useSelector((s: RootState) => s.user);
  const [step, setStep] = useState(1);
  const [fileContent, setFileContent] = useState([]);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [validatedFileContent, setValidatedFileContent] = useState(
    [] as contentType[]
  );
  const [ValidNumber, setValidNumber] = useState(0);

  const initialType = searchParams.get("type") === "teacher" ? "teacher" : "student";
  const [uploadType, setUploadType] = useState<"student" | "teacher">(
    initialType
  );
  const [existingEmails, setExistingEmails] = useState<Set<string> | null>(null);

  useEffect(() => {
    dispatch(getTenantInfo());
    
    // Fetch existing emails for this school to detect duplicates during validation
    const fetchEmails = async () => {
      try {
        const { default: apiClient } = await import("@/lib/api");
        const response = await apiClient.get('/api/proxy/users/emails');
        const raw = response.data;
        const emailArray: string[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
        const emailSet = new Set<string>(emailArray.filter(Boolean).map((e: string) => e.toLowerCase().trim()));
        setExistingEmails(emailSet);
      } catch (err) {
        console.error("Failed to fetch existing emails", err);
        setExistingEmails(new Set());
      }
    };
    fetchEmails();
  }, [dispatch]);

  useEffect(() => {
    let Valid = 0;
    let ValidArray = [] as contentType[];

    if (fileContent.length > 0 && existingEmails !== null) {
      fileContent.forEach((Content: contentType, index) => {
        const { isValid, errorMsg } = validateUserRow(Content, index, uploadType, existingEmails);
        if (isValid) {
          ValidArray.push({ ...Content, validationStatus: true });
          Valid += 1;
        } else if (!isValid) {
          ValidArray.push({ ...Content, validationStatus: false, errorMsg });
        }
      });
      setValidNumber(Valid);
      setValidatedFileContent(ValidArray);
    }
  }, [fileContent, existingEmails, uploadType]);

  return (
    <div className="w-full min-h-screen pb-8">
      <Header 
        schoolLogo={tenantInfo?.logoUrl} 
        schoolName={tenantInfo?.name || "ParaLearn School"}
      />
      
      <div className="max-w-4xl mx-auto sm:px-6 lg:px-8 space-y-6">
        {/* Page Title */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Bulk User Upload
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Upload multiple {uploadType}s at once using a CSV or Excel file
          </p>
        </div>

        {/* Progress Bar */}
        <div className="bulk-upload-progress-bar max-w-2xl mx-auto">
          <ProgressBar step={step} />
        </div>

        {/* Upload Type Toggle */}
        <div className="bulk-upload-type-toggle max-w-xl mx-auto">
          <div className="p-4 sm:p-6" style={{ background: "var(--violet-tint)", border: "1px solid var(--border-fine)", borderRadius: "var(--radius-lg)" }}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <span className="text-sm sm:text-base font-semibold text-slate-700 whitespace-nowrap">
                Upload Type:
              </span>
              <div className="flex bg-white rounded-lg p-1 border-2 border-purple-200 shadow-sm w-full sm:w-auto">
                <button
                  onClick={() => setUploadType("student")}
                  className={`flex-1 sm:flex-none px-6 py-2.5 rounded-md text-sm font-semibold transition-all ${
                    uploadType === "student"
                      ? "bg-[#641BC4] text-white shadow-md"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Students
                </button>
                <button
                  onClick={() => setUploadType("teacher")}
                  className={`flex-1 sm:flex-none px-6 py-2.5 rounded-md text-sm font-semibold transition-all ${
                    uploadType === "teacher"
                      ? "bg-[#641BC4] text-white shadow-md"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  Teachers
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Step Components */}
        <div className="bulk-upload-step-content w-full">
          {step == 1 && (
            <Step_One
              fileContent={fileContent}
              setFileContent={setFileContent}
              step={step}
              setStep={setStep}
              uploadType={uploadType}
              setOriginalFile={setOriginalFile}
              existingEmailsLoaded={existingEmails !== null}
            />
          )}
          {step == 2 && validatedFileContent.length > 0 && (
            <Step_Two
              validatedFileContent={validatedFileContent}
              setValidatedFileContent={setValidatedFileContent}
              step={step}
              setStep={setStep}
              ValidNumber={ValidNumber}
              setValidNumber={setValidNumber}
              uploadType={uploadType}
            />
          )}
          {step == 3 && validatedFileContent.length > 0 && (
            <Step_Three
              validatedFileContent={validatedFileContent}
              setValidatedFileContent={setValidatedFileContent}
              step={step}
              setStep={setStep}
              ValidNumber={ValidNumber}
              setValidNumber={setValidNumber}
              uploadType={uploadType}
              originalFile={originalFile}
            />
          )}
        </div>
      </div>
    </div>
  );
};
