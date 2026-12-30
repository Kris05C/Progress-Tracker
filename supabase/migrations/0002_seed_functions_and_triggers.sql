-- CareerPilot: Migration 0002 - Default Onboarding Seed Function & Auth Trigger

CREATE OR REPLACE FUNCTION public.initialize_user_workspace(target_user_id UUID, user_email TEXT, user_full_name TEXT DEFAULT 'Engineer')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 1. Profile
  INSERT INTO public.profiles (id, email, full_name, timezone)
  VALUES (
    target_user_id,
    COALESCE(user_email, ''),
    COALESCE(NULLIF(trim(user_full_name), ''), 'Engineer'),
    'Asia/Kolkata'
  )
  ON CONFLICT (id) DO NOTHING;

  -- 2. Notification Preferences
  INSERT INTO public.notification_preferences (user_id, push_enabled, email_enabled, in_app_enabled, timezone)
  VALUES (target_user_id, TRUE, FALSE, TRUE, 'Asia/Kolkata')
  ON CONFLICT (user_id) DO NOTHING;

  -- 3. Default Daily Schedules (only insert if user has no schedules yet)
  IF NOT EXISTS (SELECT 1 FROM public.notification_schedules WHERE user_id = target_user_id) THEN
    INSERT INTO public.notification_schedules (
      user_id, schedule_type, label, title, body, target_url, scheduled_time, timezone, is_enabled, channels
    ) VALUES
    (
      target_user_id,
      'daily_planner',
      'Daily Learning Planner (10:25 PM IST)',
      'CareerPilot – Daily Learning Planner',
      'Good evening! What are you planning to learn today? Set your targets for C++ DSA, Python, Web Development and AI Engineering. Don''t go to sleep without setting your learning commitment.',
      '/planner',
      '22:25:00',
      'Asia/Kolkata',
      TRUE,
      ARRAY['push', 'in_app']::TEXT[]
    ),
    (
      target_user_id,
      'daily_progress_audit',
      'Daily Progress Auditor (10:00 AM IST)',
      'CareerPilot – Daily Progress Audit',
      'Good morning! Time for your progress audit. What did you learn yesterday? Which targets did you complete? What did you actually code or build? Let''s compare your results with yesterday''s commitments.',
      '/progress?audit=yesterday',
      '10:00:00',
      'Asia/Kolkata',
      TRUE,
      ARRAY['push', 'in_app']::TEXT[]
    );
  END IF;

  -- 4. Default Learning Categories
  INSERT INTO public.learning_categories (user_id, code, name, color, sort_order, is_default) VALUES
    (target_user_id, 'A', 'C++ DSA', '#3b82f6', 1, TRUE),
    (target_user_id, 'B', 'Python Programming', '#10b981', 2, TRUE),
    (target_user_id, 'C', 'Web Development', '#8b5cf6', 3, TRUE),
    (target_user_id, 'D', 'AI/ML Engineering', '#f59e0b', 4, TRUE),
    (target_user_id, 'E', 'Core Computer Science', '#ec4899', 5, TRUE),
    (target_user_id, 'F', 'Projects', '#06b6d4', 6, TRUE),
    (target_user_id, 'G', 'Other', '#64748b', 7, TRUE)
  ON CONFLICT (user_id, name) DO NOTHING;

  -- 5. Default 5 Career Roadmap Tracks
  INSERT INTO public.learning_topics (user_id, track_name, title, sort_order, is_custom) VALUES
    -- TRACK 1: DSA WITH C++
    (target_user_id, 'DSA with C++', 'Fundamentals', 1, FALSE),
    (target_user_id, 'DSA with C++', 'Arrays', 2, FALSE),
    (target_user_id, 'DSA with C++', 'Strings', 3, FALSE),
    (target_user_id, 'DSA with C++', 'Searching', 4, FALSE),
    (target_user_id, 'DSA with C++', 'Sorting', 5, FALSE),
    (target_user_id, 'DSA with C++', 'Recursion', 6, FALSE),
    (target_user_id, 'DSA with C++', 'Linked lists', 7, FALSE),
    (target_user_id, 'DSA with C++', 'Stacks', 8, FALSE),
    (target_user_id, 'DSA with C++', 'Queues', 9, FALSE),
    (target_user_id, 'DSA with C++', 'Trees', 10, FALSE),
    (target_user_id, 'DSA with C++', 'Graphs', 11, FALSE),
    (target_user_id, 'DSA with C++', 'Dynamic programming', 12, FALSE),

    -- TRACK 2: PYTHON
    (target_user_id, 'Python', 'Fundamentals', 1, FALSE),
    (target_user_id, 'Python', 'Data types', 2, FALSE),
    (target_user_id, 'Python', 'Conditions', 3, FALSE),
    (target_user_id, 'Python', 'Loops', 4, FALSE),
    (target_user_id, 'Python', 'Functions', 5, FALSE),
    (target_user_id, 'Python', 'Data structures', 6, FALSE),
    (target_user_id, 'Python', 'OOP', 7, FALSE),
    (target_user_id, 'Python', 'File handling', 8, FALSE),
    (target_user_id, 'Python', 'Exception handling', 9, FALSE),
    (target_user_id, 'Python', 'Modules', 10, FALSE),
    (target_user_id, 'Python', 'Libraries', 11, FALSE),
    (target_user_id, 'Python', 'APIs', 12, FALSE),

    -- TRACK 3: FULL-STACK DEVELOPMENT
    (target_user_id, 'Full-Stack Development', 'HTML', 1, FALSE),
    (target_user_id, 'Full-Stack Development', 'CSS', 2, FALSE),
    (target_user_id, 'Full-Stack Development', 'JavaScript', 3, FALSE),
    (target_user_id, 'Full-Stack Development', 'React', 4, FALSE),
    (target_user_id, 'Full-Stack Development', 'Next.js', 5, FALSE),
    (target_user_id, 'Full-Stack Development', 'Backend development', 6, FALSE),
    (target_user_id, 'Full-Stack Development', 'FastAPI', 7, FALSE),
    (target_user_id, 'Full-Stack Development', 'Databases', 8, FALSE),
    (target_user_id, 'Full-Stack Development', 'Authentication', 9, FALSE),
    (target_user_id, 'Full-Stack Development', 'Deployment', 10, FALSE),

    -- TRACK 4: AI ENGINEERING
    (target_user_id, 'AI Engineering', 'NumPy', 1, FALSE),
    (target_user_id, 'AI Engineering', 'Pandas', 2, FALSE),
    (target_user_id, 'AI Engineering', 'Data preprocessing', 3, FALSE),
    (target_user_id, 'AI Engineering', 'Statistics', 4, FALSE),
    (target_user_id, 'AI Engineering', 'Machine learning', 5, FALSE),
    (target_user_id, 'AI Engineering', 'Deep learning', 6, FALSE),
    (target_user_id, 'AI Engineering', 'LLM APIs', 7, FALSE),
    (target_user_id, 'AI Engineering', 'Prompt engineering', 8, FALSE),
    (target_user_id, 'AI Engineering', 'Embeddings', 9, FALSE),
    (target_user_id, 'AI Engineering', 'RAG', 10, FALSE),
    (target_user_id, 'AI Engineering', 'Vector databases', 11, FALSE),
    (target_user_id, 'AI Engineering', 'AI agents', 12, FALSE),
    (target_user_id, 'AI Engineering', 'Model deployment', 13, FALSE),

    -- TRACK 5: CORE CS
    (target_user_id, 'Core CS', 'Operating Systems', 1, FALSE),
    (target_user_id, 'Core CS', 'Computer Networks', 2, FALSE),
    (target_user_id, 'Core CS', 'DBMS', 3, FALSE),
    (target_user_id, 'Core CS', 'OOP', 4, FALSE),
    (target_user_id, 'Core CS', 'System Design', 5, FALSE)
  ON CONFLICT (user_id, track_name, title) DO NOTHING;
END;
$$;

-- Trigger executed automatically whenever a new Supabase Auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.initialize_user_workspace(
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Engineer')
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
