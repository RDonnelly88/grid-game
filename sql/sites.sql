-- Sites added to gridgame.stations since the first lot, and what's been put right in the first lot, with where it all
-- came from. Run it with the project's postgres login after schema.sql, then run the daily job, which goes back and
-- gets the past year for them. Safe to run again.
--
-- Merge a change to this before running it. Builds are locked to the sites there were, so any that start between
-- running it and the daily job finishing will fail.
--
-- Most of it's from two of NESO's registers, which are at neso.energy/data-portal under its Open Data Licence:
--   CMR, the Capacity Market Register, has an address and an OS grid reference for each, to the nearest 100 m. The
--     code after it is the CMU ID. lon and lat are the middle of that square, in WGS84.
--   TEC, the Transmission Entry Capacity Register, or its Embedded Register, has where it joins the grid, which
--     should be near by. The code after it is the project number.
-- Which units are whose is from Elexon's list of BM units (data.elexon.co.uk, reference/bmunits/all).
--
-- To add one, give it the next id, and say where its name, place and kind are from.
insert into gridgame.stations (id, name, kind, lon, lat, units) values
  -- CMR SEL2T1: Richborough Energy Park, Ramsgate Road, Sandwich CT13 9NL, TR 334 621
  -- TEC PRO-001745: Richborough 400 kV, 249 MW
  (315, 'Sheaf battery', 'battery', 1.348, 51.311, '{T_SANDB-1}'),
  -- CMR THOR-7, as Balwen Limited's: Three Cocked Hat Plantation, Waplington Lane, Allerthorpe, SE 772 456
  -- TEC PRO-001484, as Thornton Facility: Thornton 400 kV, 200 MW over its first two stages
  (316, 'Thornton battery', 'battery', -0.826, 53.901, '{T_BLWNB-1}'),
  -- CMR WHIT24: Whitegate Substation, Broadgate, Oldham OL9 9XA, SD 889 035
  -- TEC PRO-000512: Whitegate 275 kV, 57 MW
  (317, 'Whitegate battery', 'battery', -2.168, 53.528, '{T_WTGTB-1}'),
  -- CMR VAR005: south of the substation, Capenhurst Lane, Capenhurst CH66 2HD, SJ 370 746
  -- TEC PRO-001557: Capenhurst 275 kV, 57 MW. Capenhurst battery is next door, and is other companies'
  (318, 'Native River battery', 'battery', -2.945, 53.265, '{T_NTRVB-1}'),
  -- CMR HCFL24, which names the unit: Chapel Farm, Luton Road, Luton LU4 9UJ, TL 034 264
  -- TEC PRO-001786: Sundon, 49.5 MW
  (319, 'Chapel Farm battery', 'battery', -0.497, 51.927, '{E_CHAPB-1}'),
  -- CMR RHT426: east of Balsillie Avenue, Glenrothes KY6 3ET, NO 254 023
  -- TEC PRO-001272: Glenrothes, 49.99 MW
  (320, 'Roaring Hill battery', 'battery', -3.203, 56.208, '{E_ROARB-1}'),
  -- CMR CUX001: off Sundridge Hill, Cuxton, Rochester ME2 1LB, TQ 716 671
  -- TEC PRO-002373: Kingsnorth 400 kV, 49.5 MW
  (321, 'Cuxton battery', 'battery', 0.465, 51.377, '{E_CUXTB-1}'),
  -- CMR CDFLW2, as Flitwick: Greenfield Road, Clayhill Farm, Westoning MK45 5JD, TL 043 327
  -- Elexon only gives this unit's code, its company (Conrad), its region (Eastern) and its size (40 MW). This is
  -- the one battery of Conrad's in the register that fits all three, and GRFL fits the road
  (322, 'Flitwick battery', 'battery', -0.482, 51.983, '{E_GRFLB-1}'),
  -- CMR SHIL26: between Shilton Cottage and the M898, Shilton Lane, Bishopton PA7 5NU, NS 447 713
  -- Embedded Register PRO-001930: Erskine, 40 MW. Erskine battery is another one, that EDF looks after
  (323, 'Shilton Lane battery', 'battery', -4.485, 55.910, '{E_SHILB-1}'),
  -- CMR CONT21: Malthouse Lane, Hurstpierpoint BN6 9LA, TQ 291 189
  -- TEC PRO-001591: Bolney 132 kV, 35.8 MW
  (324, 'Contego battery', 'battery', -0.163, 50.956, '{E_CONTB-1}'),
  -- CMR EXET29, which names the unit, as an open cycle gas turbine: Marsh Barton, Exeter EX2 8NY, SX 924 907
  (325, 'Exeter', 'gas', -3.524, 50.706, '{E_EXETR-2}'),
  -- CMR D2_251, as gas engines: Weighbridge Road, Deeside Industrial Park CH5 2UL, SJ 298 711
  (326, 'Deeside', 'gas', -3.052, 53.233, '{T_DEPKG-1}'),
  -- CMR AF3001, as Conrad (Alcoa) Limited's gas engines: Titanium Road, Waunarlwydd, Swansea SA5 4SG, SS 606 963
  (327, 'Alcoa', 'gas', -4.016, 51.649, '{E_ALCOA-1}'),
  -- CMR VI5106 and VI5107, as gas engines: Redscar Industrial Estate, Longridge Road, Preston PR2 5LX, SD 577 319
  (328, 'Redscar', 'gas', -2.643, 53.782, '{E_RDSCR-1}'),
  -- CMR CDCHA1, as gas engines: Chatterley Whitfield Enterprise Centre, Stoke-on-Trent ST6 8UW, SJ 882 532
  (329, 'Chatterley', 'gas', -2.177, 53.076, '{E_CHTRY-1}'),
  -- CMR MT3014, as gas engines: Goose House Lane, Blackburn BB3 0EH, SD 691 235
  (330, 'Goose House Lane', 'gas', -2.469, 53.707, '{E_GOSHS-1}'),
  -- CMR WB4C18, which has it as these two units: West Burton B Power Station, Retford DN22 9BL, SK 801 859
  -- Elexon calls both of them West Burton B Battery
  (331, 'West Burton battery', 'battery', -0.797, 53.364, '{T_WBURB-41,T_WBURB-43}'),
  -- CMR GRGT71 and GRGT74, which name the units, as open cycle gas turbines on diesel: Power Station Road, Isle of
  -- Grain ME3 0AR, TQ 881 751. Grain's gas plant is next door
  (332, 'Grain diesel', 'diesel', 0.706, 51.444, '{T_GRAI1G,T_GRAI4G}'),
  -- CMR PG2025, as Peak Gen Power 2's: 1 Maxwell Road, Woodston Industrial Estate, Peterborough PE2 7JB, TL 180 967
  -- It's ten 2 MW engines, on biomass. PB2023 says it's HVO, which is made from vegetable oil, and has the same site
  -- on diesel as well. Elexon calls the unit Peakgen Power 2, in its Eastern region, and has it as 20 MW
  (333, 'Peakgen', 'biomass', -0.260, 52.556, '{E_PGPETE}')
on conflict do nothing;

-- Elexon has it as East Anglia Three Limited's, the same as the first one
update gridgame.stations set units = array_append(units, 'T_EACWO-2')
  where name = 'East Anglia Three' and not 'T_EACWO-2' = any (units);
-- CMR HBF125 names E_ILMEB-1 and has it as Bumpers 1, and HBF225 names this one and has it as Bumpers 2. Both are at
-- Bumpers Farm, Ilmer HP27 9RE, SP 767 060
update gridgame.stations set units = array_append(units, 'E_THMRB-1')
  where name = 'Ilmer Lane battery' and not 'E_THMRB-1' = any (units);

-- The first lot has these as gas. CMR has them all as battery storage: CDBLK5, CDTOR5, CDWIN4, CDSWI5, and ORS004,
-- which names Carnegie Road's unit. Their meters agree, as each takes in about as much as it gives out
update gridgame.stations set kind = 'battery', name = name || ' battery'
  where kind = 'gas' and name in ('Blackpool', 'Torquay', 'Winchester', 'Swindon', 'Carnegie Road');

-- The first lot has West Burton's battery in with its gas plant
update gridgame.stations set units = array_remove(array_remove(units, 'T_WBURB-41'), 'T_WBURB-43')
  where name = 'West Burton' and units && '{T_WBURB-41,T_WBURB-43}';

-- The first lot has these as gas. CMR has both as turbines on diesel, in IQ_R25, TAL112 and TAL113, which name the units
update gridgame.stations set kind = 'diesel' where kind = 'gas' and name in ('Indian Queens', 'Taylors Lane');

-- The first lot has these at the nearest town. CMR has where they are:
--   Blackpool CDBLK5, Bristol Avenue FY2 0JF, SD 325 396
--   Torquay CDTOR5, Barton Hill Way TQ2 8JG, SX 905 663
--   Winchester CDWIN4, Port Lane, Hursley SO21 2UZ, SU 442 269
--   Swindon CDSWI5, Kingsdown Lane SN3, SU 174 891
update gridgame.stations s set lon = at.lon, lat = at.lat, near = false
  from (values
    ('Blackpool battery', -3.027, 53.849),
    ('Torquay battery', -3.544, 50.487),
    ('Winchester battery', -1.370, 51.040),
    ('Swindon battery', -1.749, 51.601)
  ) as at (name, lon, lat)
  where s.name = at.name and s.near;
