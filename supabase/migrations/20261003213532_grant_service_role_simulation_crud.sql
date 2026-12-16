
    grant select, insert, update, delete
    on table
      public.simulations,
      public.simulation_questions,
      public.simulation_attempts,
      public.simulation_answers
    to service_role;
  ;
