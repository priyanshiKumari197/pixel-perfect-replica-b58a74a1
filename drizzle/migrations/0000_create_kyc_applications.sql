CREATE TYPE public.app_role AS ENUM ('reviewer');
CREATE TYPE public.application_status AS ENUM ('draft','pending','approved','rejected','resubmission_requested');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read their own role" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Reviewer access is granted by verified email address
CREATE TABLE public.reviewer_invites (
  email text PRIMARY KEY CHECK (email = lower(email) AND length(email) <= 255),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.reviewer_invites TO service_role;
ALTER TABLE public.reviewer_invites ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.grant_invited_reviewer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND EXISTS (SELECT 1 FROM public.reviewer_invites WHERE email = lower(NEW.email)) THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'reviewer') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.grant_invited_reviewer() FROM public, anon, authenticated;
CREATE TRIGGER grant_invited_reviewer AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_invited_reviewer();

CREATE FUNCTION public.apply_reviewer_invite() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  SELECT id, 'reviewer' FROM auth.users WHERE lower(email) = NEW.email AND email_confirmed_at IS NOT NULL
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_reviewer_invite() FROM public, anon, authenticated;
CREATE TRIGGER apply_reviewer_invite AFTER INSERT ON public.reviewer_invites
FOR EACH ROW EXECUTE FUNCTION public.apply_reviewer_invite();

CREATE SEQUENCE public.application_reference_seq START 1001;
GRANT USAGE ON SEQUENCE public.application_reference_seq TO service_role;

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('KF-' || lpad(nextval('public.application_reference_seq')::text, 6, '0')),
  owner_id uuid,
  is_demo boolean NOT NULL DEFAULT false,
  full_name text NOT NULL CHECK (length(full_name) BETWEEN 2 AND 100),
  date_of_birth date NOT NULL,
  email text NOT NULL CHECK (length(email) <= 255),
  phone text NOT NULL CHECK (length(phone) <= 30),
  address text NOT NULL CHECK (length(address) <= 200),
  city text NOT NULL CHECK (length(city) <= 80),
  account_type text NOT NULL CHECK (account_type IN ('everyday','savings','business')),
  status public.application_status NOT NULL DEFAULT 'draft',
  review_note text CHECK (length(review_note) <= 500),
  manually_inspected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  decided_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX applications_owner_idx ON public.applications (owner_id, created_at DESC);
CREATE INDEX applications_status_idx ON public.applications (status, submitted_at DESC);
GRANT SELECT ON public.applications TO authenticated;
GRANT ALL ON public.applications TO service_role;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and reviewers read applications" ON public.applications FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()) OR (status <> 'draft' AND (SELECT public.has_role((SELECT auth.uid()), 'reviewer'))));

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('identity_card','passport','residence_permit')),
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL CHECK (length(file_name) <= 200),
  mime_type text NOT NULL,
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (application_id, version)
);
GRANT SELECT ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readable with the application" ON public.documents FOR SELECT TO authenticated
USING (application_id IN (SELECT id FROM public.applications));

CREATE TABLE public.ocr_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  run_by text NOT NULL CHECK (run_by IN ('customer','reviewer')),
  confidence numeric(5,2) NOT NULL CHECK (confidence BETWEEN 0 AND 100),
  fields jsonb NOT NULL,
  quality jsonb NOT NULL,
  checks jsonb NOT NULL,
  raw_text text NOT NULL CHECK (length(raw_text) <= 8000),
  document_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ocr_results_document_idx ON public.ocr_results (document_id, created_at DESC);
CREATE INDEX ocr_results_number_idx ON public.ocr_results (document_number);
GRANT SELECT ON public.ocr_results TO authenticated;
GRANT ALL ON public.ocr_results TO service_role;
ALTER TABLE public.ocr_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Readable with the document" ON public.ocr_results FOR SELECT TO authenticated
USING (document_id IN (SELECT id FROM public.documents));

CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  actor_id uuid,
  actor_role text NOT NULL CHECK (actor_role IN ('customer','reviewer','system')),
  actor_label text,
  action text NOT NULL,
  from_status public.application_status,
  to_status public.application_status,
  note text CHECK (length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX audit_events_application_idx ON public.audit_events (application_id, created_at DESC);
GRANT SELECT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reviewers read audit history" ON public.audit_events FOR SELECT TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'reviewer')) AND application_id IN (SELECT id FROM public.applications));

-- Customer view of the history, without reviewer identities
CREATE FUNCTION public.application_timeline(_application_id uuid)
RETURNS TABLE (id uuid, actor_role text, action text, from_status public.application_status, to_status public.application_status, note text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.id, e.actor_role, e.action, e.from_status, e.to_status, e.note, e.created_at
  FROM public.audit_events e JOIN public.applications a ON a.id = e.application_id
  WHERE a.id = _application_id AND a.owner_id = auth.uid() ORDER BY e.created_at DESC
$$;
REVOKE EXECUTE ON FUNCTION public.application_timeline(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.application_timeline(uuid) TO authenticated, service_role;

CREATE FUNCTION public.application_stats()
RETURNS TABLE (status public.application_status, total bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT a.status, count(*) FROM public.applications a WHERE a.status <> 'draft' GROUP BY a.status
$$;
REVOKE EXECUTE ON FUNCTION public.application_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.application_stats() TO authenticated, service_role;

CREATE FUNCTION public.register_application(_owner_id uuid, _full_name text, _date_of_birth date, _email text, _phone text, _address text, _city text, _account_type text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  INSERT INTO public.applications (owner_id, full_name, date_of_birth, email, phone, address, city, account_type)
  VALUES (_owner_id, _full_name, _date_of_birth, _email, _phone, _address, _city, _account_type) RETURNING id INTO _id;
  INSERT INTO public.audit_events (application_id, actor_id, actor_role, action, to_status)
  VALUES (_id, _owner_id, 'customer', 'registered', 'draft');
  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.register_application(uuid,text,date,text,text,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_application(uuid,text,date,text,text,text,text,text) TO service_role;

CREATE FUNCTION public.submit_document(_owner_id uuid, _application_id uuid, _document_id uuid, _document_type text, _storage_path text, _file_name text, _mime_type text, _size_bytes integer, _ocr jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE _status public.application_status; _version integer;
BEGIN
  SELECT status INTO _status FROM public.applications WHERE id = _application_id AND owner_id = _owner_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'APPLICATION_NOT_FOUND'; END IF;
  IF _status NOT IN ('draft','resubmission_requested') THEN RAISE EXCEPTION 'UPLOAD_NOT_ALLOWED'; END IF;
  SELECT coalesce(max(version),0)+1 INTO _version FROM public.documents WHERE application_id = _application_id;
  INSERT INTO public.documents (id, application_id, document_type, storage_path, file_name, mime_type, size_bytes, version)
  VALUES (_document_id, _application_id, _document_type, _storage_path, _file_name, _mime_type, _size_bytes, _version);
  INSERT INTO public.ocr_results (document_id, run_by, confidence, fields, quality, checks, raw_text, document_number)
  VALUES (_document_id, 'customer', (_ocr->>'confidence')::numeric, _ocr->'fields', _ocr->'quality', _ocr->'checks', _ocr->>'raw_text', _ocr->>'document_number');
  UPDATE public.applications SET status = 'pending', submitted_at = now(), decided_at = NULL, review_note = NULL, manually_inspected = false, updated_at = now() WHERE id = _application_id;
  INSERT INTO public.audit_events (application_id, actor_id, actor_role, action, from_status, to_status)
  VALUES (_application_id, _owner_id, 'customer', CASE WHEN _version = 1 THEN 'document_submitted' ELSE 'document_resubmitted' END, _status, 'pending');
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_document(uuid,uuid,uuid,text,text,text,text,integer,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_document(uuid,uuid,uuid,text,text,text,text,integer,jsonb) TO service_role;

CREATE FUNCTION public.record_reviewer_ocr(_reviewer_id uuid, _reviewer_label text, _application_id uuid, _document_id uuid, _ocr jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.documents WHERE id = _document_id AND application_id = _application_id) THEN RAISE EXCEPTION 'APPLICATION_NOT_FOUND'; END IF;
  INSERT INTO public.ocr_results (document_id, run_by, confidence, fields, quality, checks, raw_text, document_number)
  VALUES (_document_id, 'reviewer', (_ocr->>'confidence')::numeric, _ocr->'fields', _ocr->'quality', _ocr->'checks', _ocr->>'raw_text', _ocr->>'document_number');
  INSERT INTO public.audit_events (application_id, actor_id, actor_role, actor_label, action)
  VALUES (_application_id, _reviewer_id, 'reviewer', _reviewer_label, 'ocr_rerun');
END $$;
REVOKE EXECUTE ON FUNCTION public.record_reviewer_ocr(uuid,text,uuid,uuid,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_reviewer_ocr(uuid,text,uuid,uuid,jsonb) TO service_role;

CREATE FUNCTION public.review_application(_application_id uuid, _decision text, _note text, _inspected boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _status public.application_status; _next public.application_status; _clean text := nullif(btrim(coalesce(_note,'')),'');
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'reviewer') THEN RAISE EXCEPTION 'NOT_A_REVIEWER'; END IF;
  _next := CASE _decision WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected' WHEN 'request_resubmission' THEN 'resubmission_requested' END::public.application_status;
  IF _next IS NULL THEN RAISE EXCEPTION 'INVALID_DECISION'; END IF;
  SELECT status INTO _status FROM public.applications WHERE id = _application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'APPLICATION_NOT_FOUND'; END IF;
  IF _status <> 'pending' THEN RAISE EXCEPTION 'ALREADY_DECIDED'; END IF;
  IF _next = 'approved' AND _inspected IS NOT TRUE THEN RAISE EXCEPTION 'INSPECTION_REQUIRED'; END IF;
  IF _next <> 'approved' AND (_clean IS NULL OR length(_clean) < 5) THEN RAISE EXCEPTION 'NOTE_REQUIRED'; END IF;
  UPDATE public.applications SET status = _next, review_note = _clean, manually_inspected = coalesce(_inspected,false), decided_at = now(), updated_at = now() WHERE id = _application_id;
  INSERT INTO public.audit_events (application_id, actor_id, actor_role, actor_label, action, from_status, to_status, note)
  VALUES (_application_id, auth.uid(), 'reviewer', auth.jwt()->>'email', _next::text, _status, _next, _clean);
END $$;
REVOKE EXECUTE ON FUNCTION public.review_application(uuid,text,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_application(uuid,text,text,boolean) TO authenticated, service_role;

CREATE POLICY "Owners and reviewers open identity documents" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'identity-documents' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'reviewer'))));