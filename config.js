// AUTOCARE · el único archivo que editas: pega aquí la dirección de tu servidor (termina en /exec)
window.AUTOCARE = {
  API: "https://script.google.com/macros/s/AKfycbx2v5n08vhDiGdY6jsArmG_1OAeb4IBIvykdNapyNUKNiAymibZK5aDaDkAIebN5_wt/exec",
  WHATSAPP: "918091293",  // tu número de 9 dígitos, para los botones de tu web
  // Cuándo ofrece horas la web. La app tiene su propio horario: aquí solo se recorta lo que no quieres ofrecer.
  DESCANSO: [1],          // día de descanso: 0 domingo, 1 lunes, 2 martes, 3 miércoles, 4 jueves, 5 viernes, 6 sábado
  CERRADO: ["2026-12-25", "2027-01-01"],   // fechas sueltas en que no atienden (feriados, viajes), año-mes-día. También se cierra un día en la app: Agenda › Cerrar este día
  HORARIO: { normal: ["08:00", "18:00"], domingo: ["08:00", "14:00"] }   // el servicio tiene que terminar antes del cierre
};
