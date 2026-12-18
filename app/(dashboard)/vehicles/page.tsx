"use client";
import { Feedback } from "@/components/shared/feedback";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { compareCategory } from "@/lib/domain/contracts";
import {
  carFromVehicle,
  orderedMonthlySpecialCars,
  type Car,
  type Category,
} from "@/lib/domain/vehicle-form";
import { VehicleList } from "@/components/vehicles/VehicleList";
import {
  VehicleSheet,
  applyVehiclePatch,
  type VehicleSheetPatch,
} from "@/components/vehicles/VehicleSheet";
import { saveVehicle } from "./actions";
import { patchVehicleSheet } from "./sheet-actions";
import { deleteVehicle } from "@/lib/admin-mutations";
import { VehicleModal } from "@/components/vehicles/VehicleModal";
import { CategoryManager } from "@/components/vehicles/CategoryManager";
import { MonthlySpecialOrderManager } from "@/components/vehicles/MonthlySpecialOrderManager";
import {
  Search,
  Plus,
  Car as CarIcon,
  LayoutGrid,
  List,
  Sheet,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { notifySaved, refreshPublicSiteOrNotify } from "@/lib/public-site";

export default function VehiclesPage() {
  const [cars, setCars] = useState<Car[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBadge, setSelectedBadge] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table" | "sheet">("grid");

  const [supabase] = useState(createClient);

  const loadData = useCallback(async () => {
    return Promise.all([
      supabase.from("vehicles").select("*").order("id", { ascending: false }),
      supabase
        .from("vehicle_categories")
        .select("*")
        .order("created_at", { ascending: true }),
    ]);
  }, [supabase]);

  const applyData = useCallback(
    ([vehiclesRes, categoriesRes]: Awaited<ReturnType<typeof loadData>>) => {
      if (!vehiclesRes.error && vehiclesRes.data) {
        const mapped = vehiclesRes.data.map(carFromVehicle);
        setCars(mapped);
      }

      if (!categoriesRes.error && categoriesRes.data) {
        setCategories(
          [...categoriesRes.data].sort((a, b) =>
            compareCategory(a.name, b.name),
          ),
        );
      }

      if (vehiclesRes.error || categoriesRes.error)
        setError(
          "차량 정보를 불러오지 못했습니다. 새로고침 후 다시 시도해주세요.",
        );
      setLoading(false);
    },
    [],
  );

  const fetchData = () => loadData().then(applyData);
  useEffect(() => {
    let active = true;
    loadData().then((data) => {
      if (active) applyData(data);
    });
    return () => {
      active = false;
    };
  }, [loadData, applyData]);

  const badges = Array.from(
    new Set(cars.map((car) => car.badge).filter(Boolean)),
  ) as string[];

  const filteredCars = cars.filter((car) => {
    const matchesSearch =
      car.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      car.year.includes(searchTerm) ||
      (car.fuel || "").includes(searchTerm);
    const matchesBadge = selectedBadge ? car.badge === selectedBadge : true;
    const matchesCategory = selectedCategoryId
      ? car.category_id === selectedCategoryId
      : true;
    return matchesSearch && matchesBadge && matchesCategory;
  });

  const specialCars = orderedMonthlySpecialCars(cars);

  const stats = [
    {
      label: "전체 모델",
      value: cars.length,
      icon: CarIcon,
      color: "text-slate-600",
      bg: "bg-slate-100",
    },
  ];

  const handleSaveCar = async (carData: Car) => {
    const result = await saveVehicle(editingCar?.id ?? null, carData);
    if (result.error) throw new Error(result.error);
    if (result.site)
      notifySaved(
        editingCar ? "차량 정보를 저장했습니다." : "차량을 등록했습니다.",
        result.site,
      );
    fetchData();
    setIsModalOpen(false);
    setEditingCar(null);
  };

  /** 표 편집 셀 저장과 고객 사이트 캐시 무효화 결과를 함께 확인한다. */
  const handlePatchCar = async (id: string, patch: VehicleSheetPatch) => {
    const result = await patchVehicleSheet(id, patch);
    if (result.error) throw new Error(result.error);
    setCars((prev) =>
      prev.map((car) =>
        car.id === id ? applyVehiclePatch(car, patch, categories) : car,
      ),
    );
    if (result.site) notifySaved("차량 정보를 저장했습니다.", result.site);
    // 특가 지정/해제 시 DB가 정한 표시 순서를 순서 관리 목록에 반영한다.
    if ("is_monthly_special" in patch) fetchData();
  };

  const handleDeleteCar = async (id: string) => {
    if (window.confirm("모델과 등록된 모든 차량 정보를 삭제하시겠습니까?")) {
      const result = await deleteVehicle(id);
      if (result.error) {
        toast.error("삭제하지 못했습니다. 연결된 데이터를 확인해주세요.");
        return;
      }
      await refreshPublicSiteOrNotify("차량을 삭제했습니다.");
      fetchData();
    }
  };

  const handleEditClick = (car: Car) => {
    setEditingCar(car);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <Feedback message={error} />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            차량 관리
          </h1>
          <p className="text-slate-500">
            등록된 전체 차량 모델 및 개별 차량 리스트를 관리합니다.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <CategoryManager onCategoryChange={fetchData} />

          <button
            onClick={() => {
              setEditingCar(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-all shadow-sm shadow-blue-200"
          >
            <Plus size={18} />
            <span>새 차량 등록</span>
          </button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {stats.map((stat, i) => (
          <div
            key={i}
            className="bg-white p-4 md:p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3 md:gap-4 transition-all hover:shadow-md"
          >
            <div
              className={cn(
                "p-2.5 md:p-3 rounded-xl shrink-0",
                stat.bg,
                stat.color,
              )}
            >
              <stat.icon size={20} />
            </div>
            <div>
              <p className="text-[10px] md:text-sm font-bold text-slate-400 uppercase tracking-wider">
                {stat.label}
              </p>
              <h3 className="text-xl md:text-2xl font-bold text-slate-900">
                {stat.value}
              </h3>
            </div>
          </div>
        ))}
      </div>

      {!loading && !error && (
        <MonthlySpecialOrderManager
          key={specialCars
            .map((car) => `${car.id}:${car.monthly_special_order ?? 0}`)
            .join(",")}
          cars={specialCars}
        />
      )}

      {/* Category Tabs */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 -mb-1 no-scrollbar">
          <button
            onClick={() => setSelectedCategoryId(null)}
            className={cn(
              "whitespace-nowrap px-5 py-2 rounded-full text-sm font-bold border transition-all",
              !selectedCategoryId
                ? "bg-slate-900 border-slate-900 text-white"
                : "bg-white border-slate-200 text-slate-600 hover:border-slate-300",
            )}
          >
            전체 차량
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategoryId(cat.id)}
              className={cn(
                "whitespace-nowrap px-5 py-2 rounded-full text-sm font-bold border transition-all",
                selectedCategoryId === cat.id
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:border-slate-300",
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Filters & View Toggle */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col xl:flex-row gap-4 xl:items-center justify-between">
        <div className="flex flex-col md:flex-row gap-4 flex-1">
          <div className="relative w-full md:w-80">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={16}
            />
            <input
              type="text"
              placeholder="모델명, 연식, 연료 등으로 검색..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 transition-all font-medium"
            />
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth">
            <button
              onClick={() => setSelectedBadge(null)}
              className={cn(
                "whitespace-nowrap px-4 py-1.5 rounded-full text-[11px] font-bold border transition-all uppercase tracking-wider",
                !selectedBadge
                  ? "bg-slate-900 border-slate-900 text-white"
                  : "bg-white border-slate-200 text-slate-500 hover:border-slate-400",
              )}
            >
              전체 배지
            </button>
            {badges.map((badge) => (
              <button
                key={badge}
                onClick={() => setSelectedBadge(badge)}
                className={cn(
                  "whitespace-nowrap px-4 py-1.5 rounded-full text-[11px] font-bold border transition-all uppercase tracking-wider",
                  selectedBadge === badge
                    ? "bg-blue-600 border-blue-600 text-white"
                    : "bg-white border-slate-200 text-slate-500 hover:border-slate-400",
                )}
              >
                {badge}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 border-t xl:border-t-0 pt-4 xl:pt-0">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center shrink-0">
            <button
              aria-label="카드 보기"
              onClick={() => setViewMode("grid")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-all",
                viewMode === "grid"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              )}
            >
              <LayoutGrid size={18} />
              <span>카드</span>
            </button>
            <button
              aria-label="표 보기"
              onClick={() => setViewMode("table")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-all",
                viewMode === "table"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              )}
            >
              <List size={18} />
              <span>목록</span>
            </button>
            <button
              aria-label="표 편집"
              onClick={() => setViewMode("sheet")}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-all",
                viewMode === "sheet"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700",
              )}
            >
              <Sheet size={18} />
              <span>표 편집</span>
            </button>
          </div>
          <div className="h-6 w-px bg-slate-200 mx-1" />
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-4">
          <div className="w-10 h-10 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin" />
          <p className="text-sm font-bold text-slate-400 animate-pulse">
            차량 데이터를 불러오는 중...
          </p>
        </div>
      ) : viewMode === "sheet" ? (
        <VehicleSheet
          cars={filteredCars}
          categories={categories}
          onPatch={handlePatchCar}
          onEdit={handleEditClick}
        />
      ) : (
        <VehicleList
          cars={filteredCars}
          viewMode={viewMode}
          onEdit={handleEditClick}
          onDelete={handleDeleteCar}
        />
      )}

      {isModalOpen && (
        <VehicleModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveCar}
          car={editingCar}
          categories={categories}
        />
      )}
    </div>
  );
}
