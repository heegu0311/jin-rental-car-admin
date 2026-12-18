-- 월렌트 특가 지정 차량의 홈 표시 순서. 작은 숫자부터, 동일 순서는 최신 등록순.
-- vehicles의 기존 관리자 쓰기 / 공개 읽기 RLS를 그대로 적용한다.
ALTER TABLE public.vehicles
  ADD COLUMN monthly_special_order integer NOT NULL DEFAULT 0
  CONSTRAINT vehicles_monthly_special_order_range
    CHECK (monthly_special_order BETWEEN 0 AND 9999);

COMMENT ON COLUMN public.vehicles.monthly_special_order IS
  '월렌트 특가 지정 차량의 홈 표시 순서. 작은 숫자부터, 동일 순서는 최신 등록순. 미지정 차량은 0.';

-- 기존 지정 차량은 현재 홈과 같은 최신 등록순으로 채워 배포 직후 화면을 유지한다.
UPDATE public.vehicles v SET monthly_special_order = ordered.position - 1
FROM (
  SELECT id, row_number() OVER (ORDER BY created_at DESC, id DESC) AS position
  FROM public.vehicles WHERE is_monthly_special
) AS ordered
WHERE v.id = ordered.id AND ordered.position <= 10000;

-- 새로 지정한 차량은 맨 뒤, 지정 해제한 차량은 0으로 둔다. 모든 저장 경로(편집·표 편집)에 적용된다.
CREATE OR REPLACE FUNCTION private.place_monthly_special_vehicle()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT NEW.is_monthly_special THEN
    NEW.monthly_special_order := 0;
  ELSIF TG_OP = 'INSERT' OR NOT OLD.is_monthly_special THEN
    SELECT least(coalesce(max(v.monthly_special_order) + 1, 0), 9999)
      INTO NEW.monthly_special_order
    FROM public.vehicles v
    WHERE v.is_monthly_special AND v.id <> NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.place_monthly_special_vehicle() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER place_monthly_special_vehicle
  BEFORE INSERT OR UPDATE OF is_monthly_special ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION private.place_monthly_special_vehicle();

-- 관리자 세션과 기존 RLS를 유지하면서 지정 차량 전체 순서를 원자적으로 갱신한다.
CREATE OR REPLACE FUNCTION public.reorder_monthly_special_vehicles(vehicle_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'superadmin')
  ) THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE = '42501'; END IF;

  IF vehicle_ids IS NULL OR cardinality(vehicle_ids) NOT BETWEEN 1 AND 10000 OR
    cardinality(vehicle_ids) <> (SELECT count(DISTINCT id) FROM unnest(vehicle_ids) AS t(id))
  THEN RAISE EXCEPTION 'Invalid special vehicle list' USING ERRCODE = '22023'; END IF;

  LOCK TABLE public.vehicles IN SHARE ROW EXCLUSIVE MODE;
  IF cardinality(vehicle_ids) <> (SELECT count(*) FROM public.vehicles WHERE is_monthly_special) OR
    EXISTS (SELECT 1 FROM unnest(vehicle_ids) AS t(id)
      WHERE NOT EXISTS (SELECT 1 FROM public.vehicles v
        WHERE v.id = t.id AND v.is_monthly_special))
  THEN RAISE EXCEPTION 'Special vehicle list changed; reload before saving' USING ERRCODE = '22023'; END IF;

  UPDATE public.vehicles v SET monthly_special_order = ordered.position - 1
  FROM unnest(vehicle_ids) WITH ORDINALITY AS ordered(id, position)
  WHERE v.id = ordered.id AND v.monthly_special_order IS DISTINCT FROM ordered.position - 1;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_monthly_special_vehicles(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reorder_monthly_special_vehicles(uuid[]) TO authenticated;
