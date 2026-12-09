function pv = parametri_vehicul()
% Parametrii modelului la nivel de vehicul (model_vehicul), din aceleași date ca modelul cu PMSM.
% Ipotezele noi (nemăsurate pe componente reale) sunt marcate „ipoteză” și sunt testate în verifica_vehicul.
p = parametri_tractiune();
P = parametri_simulink();
s = P.S;
% Vehiculul mediu și ipotezele cursului (P2): g, ρ, µ_f, µ_a, raza roții
pv.M = s.V.M; pv.g = s.C2.g; pv.rho = s.C2.rho; pv.mu_f = s.C2.mu_f; pv.mu_a = s.C2.mu_a;
pv.S = s.V.S; pv.Cx = s.V.Cx; pv.r = p.r; pv.gear = p.gear; pv.eta_rd = P.T.eta_rd;
% Cele 3 motoare YM720 cu limitele temei (P4): cuplul la aderență, puterea sistemului, T_rec, n_max
pv.N = p.N; pv.Tdrive = p.Tdrive; pv.Tregen = p.Tregen; pv.Pdrive = p.Pdrive; pv.Jrot = p.Jrot;
pv.wmax = s.mot.n_max_rpm*pi/30;
pv.Mech = pv.M + pv.N*pv.Jrot*(pv.gear/pv.r)^2;     % masa echivalentă, cu inerția rotoarelor
% Pierderile unui motor pe o grilă cuplu × turație, din harta PMSM a etapei 3 (§ 4 și § 6: model d-q cu slăbire de
% câmp, aceiași p, L_d, L_q, ψ, R_s ca modelul Simscape; pierderile în fier și mecanice calibrate în C3).
% Peste limita de tensiune/curent (în afara anvelopei, unde vehiculul nu ajunge) se păstrează pierderile de la limită.
pv.loss_T = linspace(0, s.mot.M_max_Nm, 36);
pv.loss_n = linspace(50, s.mot.n_max_rpm, 41);
[TT, NN] = ndgrid(pv.loss_T, pv.loss_n);
Pm = identificare_pmsm(P.M, s.ip);
L = punct_pmsm(P.M, Pm, NN*pi/30, TT);
loss = L.SP; loss(~(L.fezabil & isfinite(loss))) = NaN;
for j = 1:size(loss, 2)                   % pe fiecare turație: cuplurile nerealizabile iau pierderea de la limită
    k = find(isfinite(loss(:, j)), 1, 'last');
    loss(k+1:end, j) = loss(k, j);
end
pv.loss_W = loss;
pv.loss_sursa = 'harta PMSM (etapa 3, § 6)';
% Convertoare: invertor SiC (ipoteză: 98,5 % mediu pe ciclu; verificată prin calculul pierderilor în etapa 4, § 2)
% × DC-DC (calculul P5, la puterea maximă)
pv.eta_inv = s.cv.dcdc.eta_invertor; pv.eta_dcdc = P.D.eta_calc; pv.eta_conv = pv.eta_inv*pv.eta_dcdc;
% Sistemele auxiliare de 12 V: consum mediu 600 W (ipoteză, ordinul de mărime al măsurătorilor INL 310–640 W)
% alimentate printr-un DC-DC 800 V → 12 V cu randament 95 % (ipoteză, convertoare comerciale 92–96 %)
pv.Paux = 600; pv.eta_ldc = 0.95;
% Bateria Molicel P50B 190s31p (fișa v1.1): curba OCV a celulei și rezistența DC (12,8 mΩ, 50 % SOC, 23 °C)
pv.Ns = p.Ns; pv.Np = p.Np; pv.Ah_cel = s.cel.Cap_Ah; pv.Unom = p.Unom;
pv.soc_bp = p.soc; pv.ocv_cel = p.ocv/p.Ns;
pv.T_bp = [273.15 298.15 318.15]; pv.soc_R = [0 0.5 1];
pv.R_tab = s.cel.R_dc_mOhm*1e-3*ones(3,3);    % fișa dă o singură valoare: fără dependență de T și SOC
pv.Tbat = 298.15; pv.soc0 = 0.9;
% Regulatorul de viteză (șoferul): ieșire -1..1, ca în C4
pv.Kp = 1.0; pv.Ki = 0.5;
% Ciclul P3 complet (accelerare, 50 km/h pe toată autonomia, frânare) pentru verificarea autonomiei
pv.p3 = [0 0; s.R3.t1 s.R3.V1; s.R3.t2 s.R3.V1; s.R3.tf 0; s.R3.tf + 1 0];
% Rulare: 2 = Drive Cycle Source (implicit FTP75), 1 = ciclul P3 (tabel), 3 = accelerare la maxim
pv.sursa = 2; pv.plin = 0; pv.panta = 0; pv.v0 = 0;
pv.dt = 0.01; pv.dtlog = 0.1; pv.tstop = 2474;
end
