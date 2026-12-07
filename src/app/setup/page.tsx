import { SchoolSetupWizard } from "@/components/wizard/school-setup-wizard";
import ProtectedRoute from "@/components/protectedRoute/protectedRoute";

const SetUpRender = () => {
  return (
    <ProtectedRoute>
      <SchoolSetupWizard />
    </ProtectedRoute>
  );
};

export default SetUpRender;
