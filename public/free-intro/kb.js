/* STRYKR AI — assistant knowledge base.
   Single source for the chat answers and the on-page FAQ.
   No statistics are included; edit facts here and on the page together. */
window.STRYKR_KB = {
  meta: {
    updated: "2026-12-07",
    languages: ["en", "es"],
    name: "STRYKR AI Assistant"
  },
  quickStart: {
    en: ["When is the next session?", "How much does it cost?", "Is it free?", "Reserve my spot"],
    es: ["¿Cuándo es la próxima sesión?", "¿Cuánto cuesta?", "¿Es gratis?", "Reservar mi lugar"]
  },
  intents: [
    {
      id: "greeting",
      keys: {
        en: ["hello", "hi ", "hey", "good morning", "good afternoon", "good evening"],
        es: ["hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "que tal"]
      },
      answer: {
        en: "Hi — I can help with dates, pricing, registration, the Zoom link, and what to expect. What would you like to know?",
        es: "Hola — puedo ayudarte con fechas, precios, inscripción, el enlace de Zoom y qué esperar. ¿Qué te gustaría saber?"
      },
      quick: {
        en: ["When is the next session?", "How much does it cost?", "Reserve my spot"],
        es: ["¿Cuándo es la próxima sesión?", "¿Cuánto cuesta?", "Reservar mi lugar"]
      }
    },
    {
      id: "sessions",
      keys: {
        en: ["when", "date", "dates", "time", "schedule", "next session", "workshop", "clinic", "sessions", "december", "january", "february", "march", "april", "june", "holiday", "how long", "until"],
        es: ["cuando", "fecha", "fechas", "hora", "horario", "proxima sesion", "sesion", "sesiones", "taller", "diciembre", "enero", "febrero", "marzo", "abril", "mayo", "junio", "feriado", "hasta cuando"]
      },
      answer: {
        en: "The AI Prompt Engineering Campaign free workshop runs every Wednesday, Thursday and Friday from Dec 9, 2026 through Jun 30, 2027, 11:15 AM to 12:30 PM MT (a 75-minute block). There are no sessions on public holidays: Dec 24, 25 and 31, Jan 1, Mar 26 (Good Friday) and Jun 18. Pick any upcoming date on the registration form and we will email the Zoom link.",
        es: "El taller gratuito de la AI Prompt Engineering Campaign es todos los miércoles, jueves y viernes, del 9 de diciembre de 2026 al 30 de junio de 2027, de 11:15 a. m. a 12:30 p. m. MT (bloque de 75 minutos). No hay sesiones en días feriados: 24, 25 y 31 de diciembre, 1 de enero, 26 de marzo (Viernes Santo) y 18 de junio. Elige cualquier fecha próxima en el formulario y te enviaremos el enlace de Zoom por correo."
      },
      quick: {
        en: ["Reserve my spot", "Is there a recording?"],
        es: ["Reservar mi lugar", "¿Hay grabación?"]
      }
    },
    {
      id: "price",
      keys: {
        en: ["price", "cost", "how much", "fee", "tuition", "pay", "payment", "cohort price"],
        es: ["precio", "costo", "cuanto", "cuánto", "tarifa", "pagar", "pago", "cuota"]
      },
      answer: {
        en: "The 60-minute intro workshop is free. The 4-week cohorts are $299 for students, $399 for educators and professors, $799 for vibe coders, and $1,199 for small-business owners. Payment plans are available.",
        es: "El taller introductorio de 60 minutos es gratis. Los cohortes de 4 semanas cuestan $299 para estudiantes, $399 para educadores y profesores, $799 para vibe coders y $1,199 para dueños de pequeños negocios. Hay planes de pago disponibles."
      },
      quick: {
        en: ["Is it free?", "Reserve my spot"],
        es: ["¿Es gratis?", "Reservar mi lugar"]
      }
    },
    {
      id: "free",
      keys: {
        en: ["free", "no cost", "$0", "zero"],
        es: ["gratis", "gratuito", "sin costo", "costo cero"]
      },
      answer: {
        en: "Yes — the 60-minute AI Prompt Engineering intro workshop is completely free. Register and you also get the one-page prompt cheat sheet.",
        es: "Sí — el taller introductorio de 60 minutos sobre IA e ingeniería de prompts es completamente gratis. Al registrarte también recibes la hoja de referencia de prompts de una página."
      },
      quick: {
        en: ["Reserve my spot", "What do I need to attend?"],
        es: ["Reservar mi lugar", "¿Qué necesito para asistir?"]
      }
    },
    {
      id: "requirements",
      keys: {
        en: ["need", "bring", "require", "prepare", "computer", "laptop", "zoom", "install", "experience", "beginner"],
        es: ["necesito", "llevar", "requiere", "preparar", "computadora", "laptop", "zoom", "instalar", "experiencia", "principiante"]
      },
      answer: {
        en: "You need a browser or the Zoom app, a stable connection, and somewhere to take notes. No AI experience is required — we start from the basics.",
        es: "Necesitas un navegador o la aplicación de Zoom, una conexión estable y algo para tomar notas. No se requiere experiencia en IA — empezamos desde lo básico."
      },
      quick: {
        en: ["Is it free?", "Reserve my spot"],
        es: ["¿Es gratis?", "Reservar mi lugar"]
      }
    },
    {
      id: "recording",
      keys: {
        en: ["recording", "recorded", "replay", "cannot attend", "can't attend", "miss", "evening", "night"],
        es: ["grabacion", "grabación", "grabado", "repeticion", "no puedo asistir", "perder", "noche", "tarde"]
      },
      answer: {
        en: "Yes. Register and we will email the recording after the session if you cannot attend live. There is no separate evening session right now; the recording covers the midday time slot.",
        es: "Sí. Regístrate y te enviaremos la grabación después de la sesión si no puedes asistir en vivo. Por ahora no hay una sesión nocturna separada; la grabación cubre el horario del mediodía."
      },
      quick: {
        en: ["Reserve my spot", "When is the next session?"],
        es: ["Reservar mi lugar", "¿Cuándo es la próxima sesión?"]
      }
    },
    {
      id: "minors",
      keys: {
        en: ["child", "kid", "minor", "under 18", "under 13", "parent", "guardian", "coppa", "student"],
        es: ["hijo", "hija", "nino", "niño", "menor", "menor de edad", "padre", "madre", "tutor", "coppa", "estudiante"]
      },
      answer: {
        en: "Yes, with a parent or guardian. A K-12 signup must be submitted by a parent or guardian, and we do not knowingly collect personal data directly from anyone under 13.",
        es: "Sí, con un padre, madre o tutor. La inscripción de K-12 debe enviarla un padre, madre o tutor, y no recopilamos a sabiendas datos personales directamente de menores de 13 años."
      },
      quick: {
        en: ["Reserve my spot", "How is my data used?"],
        es: ["Reservar mi lugar", "¿Cómo se usan mis datos?"]
      }
    },
    {
      id: "refund",
      keys: {
        en: ["refund", "cancel", "cancellation", "money back"],
        es: ["reembolso", "cancelar", "cancelacion", "cancelación", "devolucion", "devolución", "dinero de vuelta"]
      },
      answer: {
        en: "Paid cohorts are fully refundable until 48 hours before your cohort's first session. After that the seat is committed, because the cohort is capped. Email sgp@summitwealth.vip to request one. The free workshop has nothing to refund.",
        es: "Las cohortes pagadas son totalmente reembolsables hasta 48 horas antes de la primera sesión de tu cohorte. Después de eso el lugar queda comprometido, porque la cohorte es limitada. Escribe a sgp@summitwealth.vip para solicitarlo. El taller gratuito no tiene nada que reembolsar."
      },
      quick: {
        en: ["How much does it cost?", "Contact a human"],
        es: ["¿Cuánto cuesta?", "Hablar con una persona"]
      }
    },
    {
      id: "jobs",
      keys: {
        en: ["job", "guarantee", "guaranteed", "career", "placement", "employment", "get hired", "hired", "income", "salary"],
        es: ["trabajo", "empleo", "garantia", "garantizado", "garantizan", "carrera", "colocacion", "contratado", "ingresos", "salario"]
      },
      answer: {
        en: "No. We do not guarantee a job, a promotion, or any income, and anyone who does is overpromising. What we teach is practical AI skills you can show: prompts, agents, and workflows. Outcomes depend on your effort, your background, and the job market. The free workshop is the no-risk way to see whether this fits your goals.",
        es: "No. No garantizamos un empleo, un ascenso ni ingresos, y quien lo haga está prometiendo de más. Enseñamos habilidades prácticas de IA que puedes mostrar: prompts, agentes y flujos de trabajo. Los resultados dependen de tu esfuerzo, tu experiencia y el mercado laboral. El taller gratuito es la forma sin riesgo de ver si esto encaja con tus metas."
      },
      quick: {
        en: ["Is it free?", "Reserve my spot"],
        es: ["¿Es gratis?", "Reservar mi lugar"]
      }
    },
    {
      id: "zoom",
      keys: {
        en: ["zoom link", "link", "join", "meeting", "invite", "calendar"],
        es: ["enlace de zoom", "enlace", "unirme", "reunion", "reunión", "invitacion", "invitación", "calendario"]
      },
      answer: {
        en: "The Zoom link is in the confirmation email we send as soon as you register, along with the cheat sheet and an add-to-calendar link. If it does not arrive in a few minutes, check spam or contact a human.",
        es: "El enlace de Zoom viene en el correo de confirmación que enviamos apenas te registras, junto con la hoja de referencia y un enlace para agregarlo a tu calendario. Si no llega en unos minutos, revisa spam o habla con una persona."
      },
      quick: {
        en: ["Reserve my spot", "Contact a human"],
        es: ["Reservar mi lugar", "Hablar con una persona"]
      }
    },
    {
      id: "language",
      keys: {
        en: ["spanish", "espanol", "español", "bilingual", "english", "language"],
        es: ["espanol", "español", "bilingue", "bilingüe", "ingles", "inglés", "idioma"]
      },
      answer: {
        en: "The live workshop is taught in English. I answer in English and Spanish, and we will add Spanish sessions if there is demand. You can switch my language with the ES/EN button above.",
        es: "El taller en vivo se enseña en inglés. Yo respondo en inglés y español, y agregaremos sesiones en español si hay demanda. Puedes cambiar mi idioma con el botón ES/EN de arriba."
      },
      quick: {
        en: ["Switch to Spanish", "When is the next session?"],
        es: ["Cambiar a inglés", "¿Cuándo es la próxima sesión?"]
      }
    },
    {
      id: "location",
      keys: {
        en: ["where", "location", "venue", "salt lake", "utah", "in person", "address", "online"],
        es: ["donde", "dónde", "ubicacion", "ubicación", "lugar", "salt lake", "utah", "presencial", "direccion", "dirección", "en linea", "en línea"]
      },
      answer: {
        en: "The workshop is live on Zoom, based in Lehi, Utah. There is no in-person venue for this workshop.",
        es: "El taller es en vivo por Zoom, con base en Lehi, Utah. No hay sede presencial para este taller."
      },
      quick: {
        en: ["How do I get the Zoom link?", "Reserve my spot"],
        es: ["¿Cómo obtengo el enlace de Zoom?", "Reservar mi lugar"]
      }
    },
    {
      id: "register",
      keys: {
        en: ["register", "sign up", "signup", "reserve", "save my spot", "enroll", "join the workshop", "join the clinic", "book"],
        es: ["registrar", "registrarme", "inscripcion", "inscripción", "inscribirme", "reservar", "apartar", "unirme", "agendar"]
      },
      answer: {
        en: "I can take your details right here, or you can use the form on this page. Which would you prefer?",
        es: "Puedo tomar tus datos aquí mismo, o puedes usar el formulario de esta página. ¿Qué prefieres?"
      },
      quick: {
        en: ["Take my details here", "Use the form on the page"],
        es: ["Tomar mis datos aquí", "Usar el formulario de la página"]
      },
      action: "lead"
    },
    {
      id: "tracks",
      keys: {
        en: ["cohort", "track", "tracks", "4 week", "four week", "paid", "course", "curriculum", "student track", "teacher track", "smb", "vibe"],
        es: ["cohorte", "programa", "ruta", "4 semanas", "cuatro semanas", "pago", "curso", "plan de estudios", "estudiantes", "profesores", "negocio", "vibe"]
      },
      answer: {
        en: "There are five paths: the free 60-minute intro, then 4-week cohorts for students (AI Smart Learner), K-12 teachers (The AI-Ready Teacher), professors (AI for Academia), small-business owners (Build Your First Business Agent), and vibe coders (Vibe Coding That Ships).",
        es: "Hay cinco rutas: la introducción gratuita de 60 minutos y luego cohortes de 4 semanas para estudiantes (AI Smart Learner), maestros de K-12 (The AI-Ready Teacher), profesores (AI for Academia), dueños de pequeños negocios (Build Your First Business Agent) y vibe coders (Vibe Coding That Ships)."
      },
      quick: {
        en: ["How much does it cost?", "Reserve my spot"],
        es: ["¿Cuánto cuesta?", "Reservar mi lugar"]
      }
    },
    {
      id: "privacy",
      keys: {
        en: ["privacy", "data", "gdpr", "store", "sell my data", "unsubscribe", "opt out", "consent"],
        es: ["privacidad", "datos", "gdpr", "guardan", "venden mis datos", "darse de baja", "cancelar", "consentimiento"]
      },
      answer: {
        en: "We use your details to send the cheat sheet, the Zoom link, and workshop updates. We do not sell your data. You can unsubscribe from any email, and the full Privacy Notice is linked in the footer.",
        es: "Usamos tus datos para enviar la hoja de referencia, el enlace de Zoom y novedades del taller. No vendemos tus datos. Puedes darte de baja de cualquier correo, y el Aviso de Privacidad completo está en el pie de página."
      },
      quick: {
        en: ["Contact a human", "Reserve my spot"],
        es: ["Hablar con una persona", "Reservar mi lugar"]
      }
    },
    {
      id: "cheatsheet",
      keys: {
        en: ["cheat sheet", "cheatsheet", "prompt sheet", "lead magnet", "download", "pdf"],
        es: ["hoja de referencia", "chuleta", "hoja de prompts", "descargar", "pdf"]
      },
      answer: {
        en: "Register with your email and we send the one-page prompt cheat sheet right away. You can also download it from the confirmation screen.",
        es: "Regístrate con tu correo y te enviamos la hoja de referencia de prompts de una página de inmediato. También puedes descargarla desde la pantalla de confirmación."
      },
      quick: {
        en: ["Reserve my spot", "How is my data used?"],
        es: ["Reservar mi lugar", "¿Cómo se usan mis datos?"]
      }
    },
    {
      id: "booking",
      keys: {
        en: ["book", "cal.com", "calcom", "appointment", "pick a time", "reschedule", "change my time"],
        es: ["agendar", "cal.com", "calcom", "cita", "elegir hora", "reprogramar", "cambiar mi hora"]
      },
      answer: {
        en: "To pick or change your session date, use the registration form on this page: choose one of the next dates or open the full calendar. You will get the Zoom link and an add-to-calendar link by email.",
        es: "Para elegir o cambiar la fecha de tu sesión, usa el formulario de esta página: elige una de las próximas fechas o abre el calendario completo. Recibirás el enlace de Zoom y un enlace para agregarlo a tu calendario por correo."
      },
      quick: {
        en: ["Use the form on the page", "Reserve my spot"],
        es: ["Usar el formulario de la página", "Reservar mi lugar"]
      }
    },
    {
      id: "human",
      keys: {
        en: ["human", "person", "agent", "call", "phone", "email", "contact", "talk to someone", "support"],
        es: ["persona", "humano", "agente", "llamar", "telefono", "teléfono", "correo", "contacto", "hablar con alguien", "soporte"]
      },
      answer: {
        en: "Email sgp@summitwealth.vip or call/text +1 (404) 909-0073. You can also leave your email here and a human will follow up.",
        es: "Escribe a sgp@summitwealth.vip o llama/envía un mensaje al +1 (404) 909-0073. También puedes dejar tu correo aquí y una persona te contactará."
      },
      quick: {
        en: ["Leave my email", "Reserve my spot"],
        es: ["Dejar mi correo", "Reservar mi lugar"]
      },
      action: "handoff"
    },
    {
      id: "thanks",
      keys: {
        en: ["thank", "thanks", "appreciate"],
        es: ["gracias", "te agradezco", "agradecido"]
      },
      answer: {
        en: "You are welcome. Anything else I can help with — dates, pricing, or registration?",
        es: "De nada. ¿Puedo ayudarte con algo más — fechas, precios o inscripción?"
      },
      quick: {
        en: ["Reserve my spot", "When is the next session?"],
        es: ["Reservar mi lugar", "¿Cuándo es la próxima sesión?"]
      }
    },
    {
      id: "bye",
      keys: {
        en: ["bye", "goodbye", "see you", "that's all", "thats all"],
        es: ["adios", "adiós", "hasta luego", "eso es todo", "nada mas", "nada más"]
      },
      answer: {
        en: "Thanks for stopping by. You can reopen this chat anytime, or register on the page. See you in the workshop.",
        es: "Gracias por pasar. Puedes abrir este chat cuando quieras o registrarte en la página. Nos vemos en el taller."
      },
      quick: {
        en: ["Reserve my spot"],
        es: ["Reservar mi lugar"]
      }
    }
  ],
  fallback: {
    answer: {
      en: "I can help with dates, pricing, registration, the Zoom link, the recording, minors, refunds, and privacy. Could you rephrase that? Or I can connect you with a human.",
      es: "Puedo ayudar con fechas, precios, inscripción, el enlace de Zoom, la grabación, menores, reembolsos y privacidad. ¿Puedes reformularlo? O puedo conectarte con una persona."
    },
    quick: {
      en: ["When is the next session?", "How much does it cost?", "Contact a human"],
      es: ["¿Cuándo es la próxima sesión?", "¿Cuánto cuesta?", "Hablar con una persona"]
    }
  },
  lead: {
    prompts: {
      name: { en: "Great. What is your full name?", es: "Perfecto. ¿Cuál es tu nombre completo?" },
      email: { en: "Thanks, {name}. What email should we send the cheat sheet and Zoom link to?", es: "Gracias, {name}. ¿A qué correo enviamos la hoja de referencia y el enlace de Zoom?" },
      phone: { en: "Add a mobile number for text reminders (optional), or type SKIP.", es: "Agrega un número de celular para recordatorios por mensaje (opcional), o escribe OMITIR." },
      sms: { en: "Reply YES to receive text messages about this workshop (message and data rates may apply; reply STOP anytime to opt out), or type SKIP.", es: "Responde SÍ para recibir mensajes de texto sobre este taller (pueden aplicar tarifas; responde STOP para dejar de recibirlos), o escribe OMITIR." },
      consent: { en: "Last step: reply YES to agree to the Privacy Notice. By registering you confirm you are 18 or older, or a parent/guardian registering a student.", es: "Último paso: responde SÍ para aceptar el Aviso de Privacidad. Al registrarte confirmas que tienes 18 años o más, o que eres padre/madre/tutor y registras a un estudiante." },
      done: { en: "You are registered, {name}. We are emailing the cheat sheet and the Zoom link to {email}. Sessions run every Wed–Fri at 11:15 AM MT; to choose a specific date, use the form on this page.", es: "Ya estás registrado, {name}. Te enviamos la hoja de referencia y el enlace de Zoom a {email}. Las sesiones son de miércoles a viernes a las 11:15 a. m. MT; para elegir una fecha específica, usa el formulario de esta página." },
      savedNoEmail: { en: "Your details are saved, {name}, but I could not send the confirmation email just now. Please contact a human and we will send the Zoom link and cheat sheet.", es: "Tus datos están guardados, {name}, pero no pude enviar el correo de confirmación en este momento. Habla con una persona y te enviaremos el enlace de Zoom y la hoja de referencia." },
      cancelled: { en: "No problem. You can register on the page whenever you are ready.", es: "No hay problema. Puedes registrarte en la página cuando quieras." },
      badEmail: { en: "That email does not look right. Please type it again.", es: "Ese correo no parece correcto. Escríbelo de nuevo." },
      badPhone: { en: "That number does not look right. Type it again, or type SKIP.", es: "Ese número no parece correcto. Escríbelo de nuevo, o escribe OMITIR." },
      yesNo: { en: "Please reply YES or SKIP.", es: "Responde SÍ u OMITIR." }
    },
    consentText: {
      en: "By continuing you agree to our Privacy Notice (the link is at the bottom of the chat and in the page footer). We do not sell your data.",
      es: "Al continuar aceptas nuestro Aviso de Privacidad (el enlace está al pie del chat y en el pie de la página). No vendemos tus datos."
    }
  }
};

