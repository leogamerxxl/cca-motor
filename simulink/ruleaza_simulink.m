%% Simularea proiectului CCA: trei PMSM YM720 și bateria Molicel P50B (Simscape Electrical, MATLAB R2023b).
% Din folderul simulink: ruleaza_simulink. Implicit rulează ciclul P3 pe varianta cu valori medii, pornirea cu PWM
% și încărcătorul. Selecție: MODELE = {'tractiune'}; ruleaza_simulink   (cheile: 'tractiune', 'incarcator').
% Modelul la nivel de vehicul se rulează separat: model_vehicul / verifica_vehicul.
aici=fileparts(mfilename('fullpath')); addpath(aici);
if exist('MODELE','var')
    selectie=MODELE; clear MODELE
else
    selectie={'tractiune','incarcator'};
end
necunoscute=setdiff(selectie,{'tractiune','incarcator'});
if ~isempty(necunoscute)
    error('Model necunoscut: %s. Exemplele de curs vechi sunt în arhiva/ (vezi arhiva/README.md).', ...
        strjoin(necunoscute,', '));
end
if any(strcmp('tractiune',selectie))
    % Ciclul P3 scurtat: modelul cu valori medii (câteva minute).
    [mdl,p]=model_tractiune([],'mediu');
    out=sim(mdl);
    rezultate_pmsm=raport_tractiune(out,p,fullfile(aici,'rezultate'));
    % Pornirea cu PWM real (fereastră scurtă; pas 1 µs): curenții de fază și ondulațiile.
    mdl_pwm=model_tractiune();
    out_pwm=sim(mdl_pwm);
end
if any(strcmp('incarcator',selectie))
    mdl_incarcator=model_tractiune([],'incarcator');
    out_incarcator=sim(mdl_incarcator);
end
