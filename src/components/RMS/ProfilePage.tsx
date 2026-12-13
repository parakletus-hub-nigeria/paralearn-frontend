"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/reduxToolKit/store";
import {
  getCurrentUserProfile,
  updateUserProfile,
  changePassword,
  getTenantInfo,
} from "@/reduxToolKit/user/userThunks";
import { Header } from "@/components/RMS/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { User, Lock, Save, Calendar, Phone, MapPin, Mail } from "lucide-react";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import logo from "../../../public/mainLogo.svg";

export const ProfilePage = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { currentUserProfile, loading, error, success, tenantInfo } = useSelector(
    (state: RootState) => state.user
  );

  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    address: "",
    dateOfBirth: "",
    gender: "",
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  useEffect(() => {
    dispatch(getCurrentUserProfile());
  }, [dispatch]);

  useEffect(() => {
    if (currentUserProfile) {
      setProfileData({
        firstName: currentUserProfile.firstName || "",
        lastName: currentUserProfile.lastName || "",
        email: currentUserProfile.email || "",
        phoneNumber: currentUserProfile.phoneNumber || "",
        address: currentUserProfile.address || "",
        dateOfBirth: currentUserProfile.dateOfBirth
          ? new Date(currentUserProfile.dateOfBirth).toISOString().split("T")[0]
          : "",
        gender: currentUserProfile.gender || "",
      });
    }
  }, [currentUserProfile]);

  useEffect(() => {
    if (success) {
      toast.success("Profile updated successfully!");
    }
    if (error) {
      toast.error(error);
    }
  }, [success, error]);

  const validateProfile = () => {
    const nameRegex = /^[a-zA-Z\s-]+$/;
    const phoneRegex = /^\+?[\d\s-]{10,}$/;

    if (!profileData.firstName.trim()) {
      toast.error("First name is required");
      return false;
    }
    if (!nameRegex.test(profileData.firstName)) {
      toast.error("First name should only contain letters");
      return false;
    }

    if (!profileData.lastName.trim()) {
      toast.error("Last name is required");
      return false;
    }
    if (!nameRegex.test(profileData.lastName)) {
      toast.error("Last name should only contain letters");
      return false;
    }

    if (profileData.phoneNumber && !phoneRegex.test(profileData.phoneNumber)) {
      toast.error("Please enter a valid phone number (at least 10 digits)");
      return false;
    }

    return true;
  };

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentUserProfile?.id) {
      toast.error("User ID not found");
      return;
    }

    if (!validateProfile()) {
      return;
    }

    try {
      await dispatch(
        updateUserProfile({
          userId: currentUserProfile.id,
          ...profileData,
        })
      ).unwrap();
      
      toast.success("Profile updated successfully!");
      // Refresh profile data
      dispatch(getCurrentUserProfile());
    } catch (error: any) {
      console.error("Profile update error:", error);
      const errorMessage = typeof error === 'string' 
        ? error 
        : error?.message || error?.error || "Failed to update profile";
      toast.error(errorMessage);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    try {
      await dispatch(
        changePassword({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        })
      ).unwrap();

      toast.success("Password changed successfully!");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (error: any) {
      console.error("Password change error:", error);
      const errorMessage = typeof error === 'string' 
        ? error 
        : error?.message || error?.error || "Failed to change password";
      toast.error(errorMessage);
    }
  };

  return (
    <div className="w-full min-h-screen pb-8">
      <Header 
        schoolLogo={tenantInfo?.logoUrl}
        schoolName={tenantInfo?.name || "ParaLearn School"}
      />
      
      <div className="max-w-4xl mx-auto sm:px-6 lg:px-8 mt-6 sm:mt-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2" style={{ color: "var(--foreground)" }}>
            Profile Settings
          </h1>
          <p className="text-sm sm:text-base" style={{ color: "var(--foreground-muted)" }}>
            Manage your personal information and account security
          </p>
        </div>

        <Tabs defaultValue="profile" className="profile-tabs w-full">
          <TabsList className="grid w-full grid-cols-2 h-auto p-1 rounded-lg" style={{ background: "var(--surface-muted)" }}>
            <TabsTrigger 
              value="profile" 
              className="flex items-center justify-center gap-2 py-3 px-4 data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
            >
              <User className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-sm sm:text-base font-medium">Profile Information</span>
            </TabsTrigger>
            <TabsTrigger 
              value="password" 
              className="flex items-center justify-center gap-2 py-3 px-4 data-[state=active]:bg-white data-[state=active]:shadow-sm transition-all"
            >
              <Lock className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-sm sm:text-base font-medium">Change Password</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-6">
            <Card className="shadow-lg" style={{ borderColor: "var(--border-medium)" }}>
              <CardHeader className="border-b" style={{ background: "var(--violet-tint)", borderColor: "var(--border-fine)" }}>
                <CardTitle className="text-xl sm:text-2xl font-bold" style={{ color: "var(--foreground)" }}>
                  Personal Information
                </CardTitle>
                <CardDescription className="text-sm sm:text-base mt-1" style={{ color: "var(--foreground-muted)" }}>
                  Update your personal information and contact details
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-8">
                {loading && !currentUserProfile ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="relative w-20 h-20 flex items-center justify-center">
                      <Image
                        src={logo}
                        alt="Loading"
                        width={80}
                        height={80}
                        className="animate-pulse drop-shadow-lg"
                        priority
                      />
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleProfileUpdate} className="profile-info-form space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                      <div className="space-y-2">
                        <Label htmlFor="firstName" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                          First Name
                        </Label>
                        <Input
                          id="firstName"
                          value={profileData.firstName}
                          onChange={(e) =>
                            setProfileData({ ...profileData, firstName: e.target.value })
                          }
                          required
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="lastName" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                          Last Name
                        </Label>
                        <Input
                          id="lastName"
                          value={profileData.lastName}
                          onChange={(e) =>
                            setProfileData({ ...profileData, lastName: e.target.value })
                          }
                          required
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2 sm:col-span-2">
                        <Label htmlFor="email" className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                          <Mail className="w-4 h-4" />
                          Email
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          value={profileData.email}
                          disabled
                          className="h-11 cursor-not-allowed"
                        />
                        <p className="text-xs flex items-center gap-1" style={{ color: "var(--foreground-muted)" }}>
                          <Lock className="w-3 h-3" />
                          Email cannot be changed
                        </p>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="phoneNumber" className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                          <Phone className="w-4 h-4" />
                          Phone Number
                        </Label>
                        <Input
                          id="phoneNumber"
                          type="tel"
                          value={profileData.phoneNumber}
                          onChange={(e) =>
                            setProfileData({ ...profileData, phoneNumber: e.target.value })
                          }
                          placeholder="+234 123 456 7890"
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="dateOfBirth" className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                          <Calendar className="w-4 h-4" />
                          Date of Birth
                        </Label>
                        <Input
                          id="dateOfBirth"
                          type="date"
                          value={profileData.dateOfBirth}
                          onChange={(e) =>
                            setProfileData({ ...profileData, dateOfBirth: e.target.value })
                          }
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2 sm:col-span-2">
                        <Label htmlFor="gender" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                          Gender
                        </Label>
                        <select
                          id="gender"
                          value={profileData.gender}
                          onChange={(e) =>
                            setProfileData({ ...profileData, gender: e.target.value })
                          }
                          className="flex h-11 w-full rounded-md border px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          style={{ borderColor: "var(--border-medium)", color: "var(--foreground)" }}
                        >
                          <option value="">Select Gender</option>
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="address" className="text-sm font-semibold flex items-center gap-2" style={{ color: "var(--foreground)" }}>
                        <MapPin className="w-4 h-4" />
                        Address
                      </Label>
                      <Input
                        id="address"
                        value={profileData.address}
                        onChange={(e) =>
                          setProfileData({ ...profileData, address: e.target.value })
                        }
                        placeholder="Enter your full address"
                        className="h-11"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border-medium)" }}>
                      <button
                        type="submit"
                        disabled={loading}
                        className="profile-save-btn w-full sm:w-auto flex items-center justify-center gap-2 h-10 px-6 rounded-md text-white font-medium shadow-md transition-all disabled:opacity-50"
                        style={{ backgroundColor: "var(--violet-ink)" }}
                      >
                        <Save className="w-4 h-4" />
                        {loading ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="password" className="mt-6">
            <Card className="shadow-lg" style={{ borderColor: "var(--border-medium)" }}>
              <CardHeader className="border-b" style={{ background: "var(--violet-tint)", borderColor: "var(--border-fine)" }}>
                <CardTitle className="text-xl sm:text-2xl font-bold" style={{ color: "var(--foreground)" }}>
                  Change Password
                </CardTitle>
                <CardDescription className="text-sm sm:text-base mt-1" style={{ color: "var(--foreground-muted)" }}>
                  Update your password to keep your account secure
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 sm:p-8">
                <form onSubmit={handlePasswordChange} className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      Current Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showPasswords.current ? "text" : "password"}
                        value={passwordData.currentPassword}
                        onChange={(e) =>
                          setPasswordData({
                            ...passwordData,
                            currentPassword: e.target.value,
                          })
                        }
                        required
                        placeholder="Enter your current password"
                        className="h-11 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowPasswords({ ...showPasswords, current: !showPasswords.current })
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        style={{ color: "var(--foreground-muted)" }}
                        aria-label={showPasswords.current ? "Hide password" : "Show password"}
                      >
                        {showPasswords.current ? (
                          <FaEye className="w-4 h-4" />
                        ) : (
                          <FaEyeSlash className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newPassword" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      New Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showPasswords.new ? "text" : "password"}
                        value={passwordData.newPassword}
                        onChange={(e) =>
                          setPasswordData({
                            ...passwordData,
                            newPassword: e.target.value,
                          })
                        }
                        required
                        minLength={6}
                        placeholder="Enter new password (min. 6 characters)"
                        className="h-11 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowPasswords({ ...showPasswords, new: !showPasswords.new })
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        style={{ color: "var(--foreground-muted)" }}
                        aria-label={showPasswords.new ? "Hide password" : "Show password"}
                      >
                        {showPasswords.new ? (
                          <FaEye className="w-4 h-4" />
                        ) : (
                          <FaEyeSlash className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>Password must be at least 6 characters</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      Confirm New Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showPasswords.confirm ? "text" : "password"}
                        value={passwordData.confirmPassword}
                        onChange={(e) =>
                          setPasswordData({
                            ...passwordData,
                            confirmPassword: e.target.value,
                          })
                        }
                        required
                        minLength={6}
                        placeholder="Confirm your new password"
                        className="h-11 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowPasswords({ ...showPasswords, confirm: !showPasswords.confirm })
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        style={{ color: "var(--foreground-muted)" }}
                        aria-label={showPasswords.confirm ? "Hide password" : "Show password"}
                      >
                        {showPasswords.confirm ? (
                          <FaEye className="w-4 h-4" />
                        ) : (
                          <FaEyeSlash className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {passwordData.newPassword &&
                      passwordData.confirmPassword &&
                      passwordData.newPassword !== passwordData.confirmPassword && (
                        <p className="text-xs" style={{ color: "var(--crimson-signal)" }}>Passwords do not match</p>
                      )}
                  </div>

                  <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t" style={{ borderColor: "var(--border-medium)" }}>
                    <button
                      type="submit"
                      disabled={loading || passwordData.newPassword !== passwordData.confirmPassword}
                      className="w-full sm:w-auto flex items-center justify-center gap-2 h-10 px-6 rounded-md text-white font-medium shadow-md transition-all disabled:opacity-50"
                      style={{ backgroundColor: "var(--violet-ink)" }}
                    >
                      <Lock className="w-4 h-4" />
                      {loading ? "Changing..." : "Change Password"}
                    </button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};
