function P = parametri_simulink()
%PARAMETRI_SIMULINK Toate mărimile folosite de modelele Simulink, calculate cu scripturile MATLAB ale
%   proiectului (etapele 2, 3 și 4), ca valorile din Simulink să fie aceleași cu cele din calcule.
%   P.S – datele (vehicul mediu, baterie, ipoteze), P.M – datele și calibrarea pierderilor unui motor YM720
%   (CALIBRARE_PIERDERI, etapa 3; parametrii d-q: IDENTIFICARE_PMSM(P.M, P.S.ip), tot în P.S.Pm),
%   P.T – tema P4, P.D – DC-DC bidirecțional, P.I – invertorul trifazat (frecvența PWM), P.C – încărcătorul,
%   P.veh – sarcina vehiculului raportată la arborele unui motor (SARCINA_VEHICUL, etapa 3: J, a0, a2).
aici = fileparts(mfilename('fullpath'));
addpath(fullfile(aici, '..', 'etapa4-convertoare', 'matlab'));   % adaugă și etapele 3 și 2
S = incarca_date4();
P.S = S;  P.M = S.M;  P.T = S.T;
P.D = dimensionare_dcdc(S);
P.I = dimensionare_invertor(S);
P.C = dimensionare_incarcator(S);
P.veh = sarcina_vehicul(S, S.M, S.T);
P.dir_modele = fullfile(aici, 'modele');
P.dir_rezultate = fullfile(aici, 'rezultate');
end
