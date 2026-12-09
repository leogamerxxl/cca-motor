function p = parametri_tractiune()
% Date de proiect (vehiculul mediu) și ipoteze electrice separate de fișa YM720.
P = parametri_simulink();
s = P.S; d = P.D;
p.N = s.mot.numar_motoare;
p.Ns = s.B.Ns; p.Np = s.B.Np; p.Ah = s.B.Cap_Ah;
p.Umin = s.B.U_min; p.Unom = s.B.U_nom; p.Umax = s.B.U_max;
p.Rpack = s.cel.R_dc_mOhm*1e-3*p.Ns/p.Np;
p.Idis = min(s.cel.I_max_cont*p.Np, d.I_bat_max);
p.Ichg = 25*p.Np; % P50B, fișa v1.1, curent maxim de încărcare, cu supraveghere termică
curve = s.cv.incarcator.curba_descarcare_02C;
q = curve.Q_mAh(:)'; v = curve.U_V(:)';
% Curba măsurată sub sarcină de 0,2C, corectată cu I*R la 23 °C.
p.soc = fliplr(1-q/q(end));
p.ocv = fliplr(v + 0.2*s.cel.Cap_Ah*s.cel.R_dc_mOhm*1e-3)*p.Ns;
p.ocv([1 end]) = [p.Umin p.Umax];
p.soc0 = 0.5;
p.chargeBus=P.C.U_dc; p.chargeCC=P.C.I_CC; p.chargeCV=P.C.U_CV;
p.chargeCut=P.C.I_taiere; p.chargeL=P.C.L; p.chargeFreq=s.cv.incarcator.f_s_max_Hz;
p.chargeSOC=s.cv.incarcator.SOC_initial;
p.bus = d.U_dc; p.nleg = d.N_faze; p.Ldc = d.L; p.Cdc = d.C;
p.fdc = d.f_s; p.finv = s.cv.chopper.f_pwm_Hz;   % înlocuită mai jos pentru invertorul trifazat (după f_e,max)
p.Ron = s.cv.dcdc.modul.R_DS_on_cald_mOhm*1e-3;
p.Jrot = s.ip.J_rotor_kgm2; p.r = s.C2.r; p.gear = s.ip.k_rd;
p.Jveh = s.V.M*(p.r/p.gear)^2;
p.roll = p.N*P.veh.a0; p.drag = p.N*P.veh.a2;
p.Trated = s.mot.M_n_Nm; p.Tpeak = s.mot.M_max_Nm;
p.Tdrive = min(p.Tpeak,P.T.Mm_max_nec);
p.Tregen = min(p.Tdrive,P.T.T_rec_max);
p.Pdrive = min(P.T.P_lim_motor,s.mot.P_max_kW*1000);
p.w50 = s.R3.V1*p.gear/p.r; p.ramp = s.R3.t1;
p.hold = 2; p.stop = 2*p.ramp + p.hold + s.ip.simulare.C_t_oprire;
% PROFILUL DE VITEZĂ (reglabil): coloana 1 = timpul [s], coloana 2 = viteza vehiculului [km/h].
% Implicit ciclul P3 scurtat: rampa de accelerare din etapa 3 până la 50 km/h, palier 2 s, frânare, oprire.
% Se poate înlocui cu orice tabel, de ex. p.profil = [0 0; 5 30; 15 30; 20 60; 30 60; 40 0; 42 0];
% durata simulării variantei medii urmează automat ultimul moment din tabel.
v50 = s.R3.V1*3.6;
p.profil = [0 0; p.ramp v50; p.ramp+p.hold v50; 2*p.ramp+p.hold 0; p.stop 0];
% Parametrii electrici ai PMSM (curenții dq sunt valori de vârf pe fază).
% YASA nu publică pp, Ld, Lq și fluxul pentru YM720: acestea sunt ipoteze, scrise o singură dată în
% etapa3-tema-motor/date/ipoteze_masina.json (cheia pmsm), de unde le citește și harta de randament PMSM a etapei 3.
% Ele sunt verificate mai jos față de catalog (cuplul maxim la viteza de colț și n_max trebuie realizabile cu
% Udc = 800 V și curentul maxim).
q = s.ip.pmsm;
p.pp = q.pp; p.Ld = q.Ld_H; p.Lq = q.Lq_H; p.psi = q.psi_Wb;
p.Kt = 1.5*p.pp*p.psi;
% Rs din datele etapei 3: la punctul nominal (M_n, P_n) pierderile totale sunt P_n(1/eta_n - 1), din care
% cota_Cu în înfășurări = 1,5 Rs i_q,n^2  =>  Rs = cota_Cu * P_n (1/eta_n - 1) / (1,5 (M_n/Kt)^2).
iq_n = s.mot.M_n_Nm/p.Kt;
p.Rs = s.ip.cota_Cu*s.mot.P_n_kW*1e3*(1/s.ip.eta_n-1)/(1.5*iq_n^2);
% Verificări față de catalog: tensiunea de fază maximă (vârf) în zona liniară cu injecție min-max este Udc/sqrt(3).
Vmax = p.bus/sqrt(3); Imax = s.mot.M_max_Nm/p.Kt;
w_colt = s.mot.P_max_kW*1e3/s.mot.M_max_Nm;               % viteza de colț [rad/s] = P_max / M_max
we = p.pp*w_colt;
v_colt = hypot(we*p.Lq*Imax, p.Rs*Imax + we*p.psi);       % i_d = 0: v_d = -ω_e L_q i_q, v_q = R_s i_q + ω_e ψ
w_max = s.mot.n_max_rpm*pi/30; we_max = p.pp*w_max;
psi_min = p.psi - p.Ld*Imax;                              % slăbire de câmp maximă (i_d = -I_max)
p.verificare = struct('Imax_A',Imax,'w_colt_rad_s',w_colt,'U_colt_V',v_colt,'Umax_faza_V',Vmax, ...
    'n_max_atins_rpm',30/pi*Vmax/(p.pp*max(psi_min,eps)),'Rs_Ohm',p.Rs);
assert(v_colt <= Vmax, 'PMSM: cuplul maxim nu este realizabil la viteza de colț (%.0f V > %.0f V).', v_colt, Vmax);
assert(we_max*max(psi_min,0) <= Vmax, 'PMSM: n_max nu este atins nici cu slăbire de câmp maximă.');
p.Imax = Imax;     % curentul de fază maxim (vârf) = M_max/K_t: protecția PMSM (cercul de curent din FOC)
p.kV = q.kV;       % rezerva de tensiune a slăbirii de câmp: |v_dq| ≤ 0,95·U_dc/√3
% Panta drumului [%] (0 = drum orizontal) și cuplul ei la arborele motoarelor pe unitatea de sin(α).
p.panta = 0;
p.Tpanta = s.V.M*P.S.C2.g*p.r/(p.gear*P.T.eta_rd);
% Frecvența PWM a invertoarelor trifazate: 10 kHz (etapa 4) este a chopperului echivalent MCC din curs. Pentru PMSM
% contează frecvența electrică: cu p = 10 perechi de poli, la 10 000 rot/min f_e = 1 667 Hz. Comanda vectorială
% discretă cere cel puțin ~12 eșantioane pe perioada electrică, deci f_PWM ≥ 12·f_e = 20 kHz (uzual la SiC).
fe_max = p.pp*s.mot.n_max_rpm/60;
p.finv = max(p.finv, 1e3*ceil(12*fe_max/1e3));
p.Ts = 1e-6; p.Ti = 1/p.finv; p.Tdc = 1/p.fdc;
p.TsMediu = min(1e-5, 1/(10*p.finv));   % varianta medie: generatorul PWM nativ cere pas ≤ 1/(10·f_PWM) (5 µs la 20 kHz)
p.stopPWM = 0.1;    % fereastra simulată de varianta cu comutație (pornirea, cu PWM și curenții de fază)
p.wi = 2*pi*500; p.wdc = 2*pi*1000;
% Bucla de tensiune a magistralei de 800 V: invertoarele la putere constantă sunt o rezistență negativă
% (−U²/P) care pune un pol instabil la P/(U²·C) ≈ 455 rad/s la 519 kW; bucla trebuie să fie clar mai rapidă
% (150 Hz = 942 rad/s, de 6,7 ori mai lentă decât bucla de curent a DC-DC-ului).
p.wbus = 2*pi*150;
p.ww = s.ip.simulare.C_wn_viteza;
assert(all(diff(p.soc)>0) && all(diff(p.ocv)>0) && p.nleg==4);
end
