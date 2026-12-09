function S = incarca_date4()
%INCARCA_DATE4 Datele pentru P5-P6: rezultatele etapelor 2 și 3 și ipotezele convertoarelor.
%   S – structura din etapa 3 (INCARCA_DATE) completată cu:
%   S.M  – datele și calibrarea pierderilor unui motor (CALIBRARE_PIERDERI, etapa 3)
%   S.Pm – parametrii d-q ai PMSM (IDENTIFICARE_PMSM, etapa 3)
%   S.T  – tema de proiect (TEMA_PROIECT)
%   S.cv – ipotezele convertoarelor (../date/convertoare.json)

aici = fileparts(mfilename('fullpath'));
addpath(fullfile(aici, '..', '..', 'etapa3-tema-motor', 'matlab'));
S = incarca_date();
S.M = calibrare_pierderi(S.mot, S.ip);
S.Pm = identificare_pmsm(S.M, S.ip);
S.T = tema_proiect(S, S.M);
S.cv = jsondecode(fileread(fullfile(aici, '..', 'date', 'convertoare.json')));
end
