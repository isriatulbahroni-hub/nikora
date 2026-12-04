extends Node3D

const SCENE_DATA_PATH := "res://data/jakarta-sarinah.json"
const PLAYER_SPAWN := Vector2(-9.713, -0.378)
const PLAYER_WALK_SPEED := 5.0
const PLAYER_RUN_SPEED := 9.0
const GRAVITY := 22.0
const CAMERA_DISTANCE := 10.0
const DETAILED_BUILDING_RADIUS := 220.0

var _scene_data: Dictionary = {}
var _camera_yaw := 0.0
var _camera_pitch := 0.25
var _dragging_camera := false
var _player: CharacterBody3D
var _camera: Camera3D
var _status_label: Label
var _tree_count := 0
var _avatar: Node3D
var _avatar_animation_player: AnimationPlayer
var _current_avatar_animation := ""

var _road_material: ShaderMaterial
var _wall_material: StandardMaterial3D
var _roof_material: StandardMaterial3D
var _window_material: StandardMaterial3D
var _window_frame_material: StandardMaterial3D
var _land_material: StandardMaterial3D
var _water_material: StandardMaterial3D
var _pavement_material: StandardMaterial3D


func _ready() -> void:
	_create_environment()
	_create_materials()
	_create_hud()
	if not _load_scene_data():
		return

	_create_ground()
	_build_land(_scene_data.get("land", []))
	_build_water(_scene_data.get("water", []))
	_build_roads(_scene_data.get("roads", []))
	_build_crossings(_scene_data.get("crossings", []))
	_build_street_features(_scene_data.get("streetFeatures", []))
	_build_buildings(_scene_data.get("buildings", []))
	_build_trees(_scene_data.get("trees", []))
	_build_shops(_scene_data.get("shops", []))
	_create_player()
	_update_status()


func _create_environment() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color("#47718c")
	sky_material.sky_horizon_color = Color("#d0cfc3")
	sky_material.ground_bottom_color = Color("#343a3b")
	sky_material.ground_horizon_color = Color("#989a91")
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color("#c7d2d3")
	environment.ambient_light_energy = 0.45
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world_environment.environment = environment
	add_child(world_environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -28.0, 0.0)
	sun.light_energy = 0.8
	sun.shadow_enabled = true
	add_child(sun)


func _create_materials() -> void:
	var road_shader := Shader.new()
	road_shader.code = """
shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

varying vec3 world_position;

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 cell = floor(world_position.xz * 1.7);
	float grain = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
	float patch = smoothstep(0.35, 0.85, fract(sin(dot(floor(world_position.xz * 0.16), vec2(4.17, 91.7))) * 1531.37));
	ALBEDO = mix(vec3(0.10, 0.11, 0.115), vec3(0.17, 0.175, 0.175), grain * 0.22 + patch * 0.12);
	ROUGHNESS = 0.94;
}
"""
	_road_material = ShaderMaterial.new()
	_road_material.shader = road_shader

	_wall_material = StandardMaterial3D.new()
	_wall_material.vertex_color_use_as_albedo = true
	_wall_material.roughness = 0.86
	_wall_material.cull_mode = BaseMaterial3D.CULL_DISABLED

	_roof_material = StandardMaterial3D.new()
	_roof_material.vertex_color_use_as_albedo = true
	_roof_material.roughness = 0.95
	_roof_material.cull_mode = BaseMaterial3D.CULL_DISABLED

	_window_material = StandardMaterial3D.new()
	_window_material.albedo_color = Color("#263e49")
	_window_material.metallic = 0.15
	_window_material.roughness = 0.25
	_window_material.cull_mode = BaseMaterial3D.CULL_DISABLED

	_window_frame_material = StandardMaterial3D.new()
	_window_frame_material.albedo_color = Color("#66747a")
	_window_frame_material.roughness = 0.48
	_window_frame_material.cull_mode = BaseMaterial3D.CULL_DISABLED

	_land_material = StandardMaterial3D.new()
	_land_material.vertex_color_use_as_albedo = true
	_land_material.roughness = 0.98

	_water_material = StandardMaterial3D.new()
	_water_material.albedo_color = Color("#317e8e")
	_water_material.roughness = 0.22
	_water_material.metallic = 0.1

	_pavement_material = StandardMaterial3D.new()
	_pavement_material.albedo_color = Color("#96978d")
	_pavement_material.roughness = 0.98


func _create_hud() -> void:
	var canvas := CanvasLayer.new()
	canvas.layer = 5
	add_child(canvas)

	var panel := PanelContainer.new()
	panel.position = Vector2(18.0, 18.0)
	panel.custom_minimum_size = Vector2(340.0, 82.0)
	canvas.add_child(panel)

	var margin := MarginContainer.new()
	margin.add_theme_constant_override("margin_left", 14)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_top", 10)
	margin.add_theme_constant_override("margin_bottom", 10)
	panel.add_child(margin)

	var content := VBoxContainer.new()
	content.add_theme_constant_override("separation", 4)
	margin.add_child(content)
	var title := Label.new()
	title.text = "NUSANTARA · SARINAH–THAMRIN"
	title.add_theme_color_override("font_color", Color("#b5dce9"))
	title.add_theme_font_size_override("font_size", 12)
	content.add_child(title)
	_status_label = Label.new()
	_status_label.text = "Memuat snapshot OSM…"
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	content.add_child(_status_label)
	var controls := Label.new()
	controls.text = "WASD jalan · Shift lari · seret kamera"
	controls.add_theme_font_size_override("font_size", 11)
	content.add_child(controls)

	_create_touch_controls(canvas)


func _create_touch_controls(canvas: CanvasLayer) -> void:
	var controls := GridContainer.new()
	controls.columns = 3
	controls.position = Vector2(22.0, -178.0)
	controls.anchor_top = 1.0
	controls.anchor_bottom = 1.0
	controls.visible = DisplayServer.is_touchscreen_available()
	controls.add_theme_constant_override("h_separation", 6)
	controls.add_theme_constant_override("v_separation", 6)
	canvas.add_child(controls)

	_add_touch_spacer(controls)
	_add_action_button(controls, "↑", "move_forward")
	_add_touch_spacer(controls)
	_add_action_button(controls, "←", "move_left")
	_add_action_button(controls, "↓", "move_back")
	_add_action_button(controls, "→", "move_right")
	_add_touch_spacer(controls)
	_add_action_button(controls, "LARI", "run")


func _add_touch_spacer(parent: GridContainer) -> void:
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(54.0, 48.0)
	parent.add_child(spacer)


func _add_action_button(parent: GridContainer, label: String, action: String) -> void:
	var button := Button.new()
	button.text = label
	button.custom_minimum_size = Vector2(54.0, 48.0)
	button.button_down.connect(Input.action_press.bind(action))
	button.button_up.connect(Input.action_release.bind(action))
	parent.add_child(button)


func _load_scene_data() -> bool:
	if not FileAccess.file_exists(SCENE_DATA_PATH):
		_status_label.text = "Snapshot belum ada. Jalankan node godot/nusantara-prototype/scripts/fetch_scene_data.mjs dari root repo."
		push_error("Missing OSM scene data: %s" % SCENE_DATA_PATH)
		return false

	var file := FileAccess.open(SCENE_DATA_PATH, FileAccess.READ)
	if file == null:
		_status_label.text = "Snapshot OSM tidak dapat dibuka."
		push_error("Cannot open OSM scene data: %s" % FileAccess.get_open_error())
		return false

	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if not parsed is Dictionary:
		_status_label.text = "Format snapshot OSM tidak valid."
		push_error("OSM scene data must be a JSON object.")
		return false
	_scene_data = parsed
	return true


func _create_ground() -> void:
	var ground := StaticBody3D.new()
	ground.name = "Ground"
	var mesh_instance := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(1800.0, 1800.0)
	mesh_instance.mesh = plane
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#60645d")
	material.roughness = 1.0
	mesh_instance.material_override = material
	mesh_instance.position.y = -0.16
	ground.add_child(mesh_instance)

	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1800.0, 0.3, 1800.0)
	collision.shape = shape
	collision.position.y = -0.16
	ground.add_child(collision)
	add_child(ground)


func _build_land(features: Array) -> void:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0
	for feature in features:
		var points := _valid_polygon(feature.get("geometry", []))
		if points.size() < 3:
			continue
		var tags: Dictionary = feature.get("tags", {})
		var color := Color("#657c5c")
		if tags.get("landuse", "") in ["retail", "commercial", "residential"]:
			color = Color("#888981")
		elif tags.get("natural", "") == "scrub":
			color = Color("#6a785e")
		_add_polygon(tool, points, 0.01, color)
		count += 1
	if count > 0:
		_add_mesh(_commit_mesh(tool, _land_material), "OSM landcover")


func _build_water(features: Array) -> void:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0
	for feature in features:
		var points := _valid_polygon(feature.get("geometry", []))
		if points.size() < 3:
			continue
		_add_polygon(tool, points, 0.035, Color.WHITE)
		count += 1
	if count > 0:
		_add_mesh(_commit_mesh(tool, _water_material), "OSM water")


func _build_roads(features: Array) -> void:
	var road_tool := SurfaceTool.new()
	var pavement_tool := SurfaceTool.new()
	var white_tool := SurfaceTool.new()
	var yellow_tool := SurfaceTool.new()
	road_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	pavement_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	white_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	yellow_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var road_count := 0
	var pavement_count := 0

	for feature in features:
		var properties: Dictionary = feature.get("tags", {})
		var road_class := str(properties.get("highway", ""))
		var geometry: Array = feature.get("geometry", [])
		if geometry.size() < 2:
			continue
		var width := _road_width(properties, road_class)
		if road_class in ["cycleway", "footway", "path", "pedestrian", "steps"]:
			_add_polyline(pavement_tool, geometry, width, 0.02)
			pavement_count += 1
		else:
			_add_polyline(road_tool, geometry, width, 0.045)
			_add_markings(white_tool, yellow_tool, geometry, width, road_class, properties)
			road_count += 1

	if road_count > 0:
		var road_mesh := _add_mesh(_commit_mesh(road_tool, _road_material), "OSM asphalt roads")
		if road_mesh:
			road_mesh.create_trimesh_collision()
	if pavement_count > 0:
		_add_mesh(_commit_mesh(pavement_tool, _pavement_material), "OSM pedestrian paths")
	var white_material := StandardMaterial3D.new()
	white_material.albedo_color = Color("#deddd1")
	white_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var yellow_material := StandardMaterial3D.new()
	yellow_material.albedo_color = Color("#efc34d")
	yellow_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_add_mesh(_commit_mesh(white_tool, white_material), "OSM white lane markings")
	_add_mesh(_commit_mesh(yellow_tool, yellow_material), "OSM yellow center lines")


func _build_crossings(features: Array) -> void:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0
	for feature in features:
		var points := _points_3d(feature.get("geometry", []), 0.09)
		if points.size() < 2:
			continue
		for index in range(points.size() - 1):
			var start: Vector3 = points[index]
			var end: Vector3 = points[index + 1]
			var direction := Vector3(end.x - start.x, 0.0, end.z - start.z)
			var segment_length := direction.length()
			if segment_length < 0.1:
				continue
			direction = direction.normalized()
			var perpendicular := Vector3(-direction.z, 0.0, direction.x)
			var span := _nearest_road_width(Vector2((start.x + end.x) * 0.5, (start.z + end.z) * 0.5))
			var stripe_count := int(segment_length / 1.25)
			for stripe_index in range(stripe_count):
				var distance := (float(stripe_index) + 0.5) * segment_length / float(stripe_count)
				var center := start.lerp(end, distance / segment_length)
				_add_strip(tool, center - perpendicular * span * 0.5, center + perpendicular * span * 0.5, 0.42)
				count += 1
	if count == 0:
		return
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("#e6e3d8")
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_add_mesh(_commit_mesh(tool, material), "OSM marked pedestrian crossings")


func _nearest_road_width(point: Vector2) -> float:
	var nearest_distance := INF
	var nearest_width := 12.0
	for feature in _scene_data.get("roads", []):
		var tags: Dictionary = feature.get("tags", {})
		var road_class := str(tags.get("highway", ""))
		if road_class in ["cycleway", "footway", "path", "pedestrian", "steps"]:
			continue
		var points := _points_3d(feature.get("geometry", []), 0.0)
		for index in range(points.size() - 1):
			var a := Vector2(points[index].x, points[index].z)
			var b := Vector2(points[index + 1].x, points[index + 1].z)
			var segment := b - a
			var amount := clampf((point - a).dot(segment) / maxf(segment.length_squared(), 0.001), 0.0, 1.0)
			var distance := point.distance_to(a + segment * amount)
			if distance < nearest_distance:
				nearest_distance = distance
				nearest_width = _road_width(tags, road_class)
	return clampf(nearest_width, 3.0, 32.0) if nearest_distance <= 24.0 else 12.0


func _build_street_features(features: Array) -> void:
	var tool := SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0
	for feature in features:
		var position: Array = feature.get("position", [])
		if position.size() < 2:
			continue
		var center := Vector3(float(position[0]), 0.0, float(position[1]))
		var kind := str(feature.get("kind", ""))
		var tags: Dictionary = feature.get("tags", {})
		match kind:
			"street_lamp":
				_add_box(tool, center + Vector3(0.0, 2.2, 0.0), Vector3(0.12, 4.4, 0.12), Color("#555955"))
				_add_box(tool, center + Vector3(0.45, 4.25, 0.0), Vector3(0.95, 0.12, 0.2), Color("#d5cda9"))
			"traffic_signal":
				_add_box(tool, center + Vector3(0.0, 1.7, 0.0), Vector3(0.12, 3.4, 0.12), Color("#555955"))
				_add_box(tool, center + Vector3(0.0, 3.05, 0.0), Vector3(0.35, 0.82, 0.25), Color("#303432"))
				_add_box(tool, center + Vector3(0.0, 3.3, -0.14), Vector3(0.16, 0.13, 0.035), Color("#d34b3f"))
				_add_box(tool, center + Vector3(0.0, 3.05, -0.14), Vector3(0.16, 0.13, 0.035), Color("#e6c348"))
				_add_box(tool, center + Vector3(0.0, 2.8, -0.14), Vector3(0.16, 0.13, 0.035), Color("#69a76e"))
			"bus_stop":
				_add_box(tool, center + Vector3(0.0, 1.2, 0.0), Vector3(0.1, 2.4, 0.1), Color("#4c5558"))
				_add_box(tool, center + Vector3(0.0, 2.0, -0.08), Vector3(0.48, 0.55, 0.12), Color("#267c9b"))
				if str(tags.get("shelter", "")) == "yes":
					_add_box(tool, center + Vector3(0.0, 2.65, 0.0), Vector3(3.2, 0.12, 1.4), Color("#59666a"))
					_add_box(tool, center + Vector3(-1.35, 1.25, 0.0), Vector3(0.1, 2.5, 0.1), Color("#667174"))
					_add_box(tool, center + Vector3(1.35, 1.25, 0.0), Vector3(0.1, 2.5, 0.1), Color("#667174"))
					_add_box(tool, center + Vector3(0.0, 0.62, 0.3), Vector3(1.8, 0.12, 0.45), Color("#806e57"))
			"bench":
				_add_box(tool, center + Vector3(0.0, 0.55, 0.0), Vector3(1.35, 0.12, 0.42), Color("#806e57"))
				_add_box(tool, center + Vector3(-0.5, 0.25, 0.0), Vector3(0.1, 0.5, 0.34), Color("#565c59"))
				_add_box(tool, center + Vector3(0.5, 0.25, 0.0), Vector3(0.1, 0.5, 0.34), Color("#565c59"))
			_:
				continue
		count += 1
	if count == 0:
		return
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.roughness = 0.82
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	_add_mesh(_commit_mesh(tool, material), "OSM mapped street furniture and signals")


func _road_width(properties: Dictionary, road_class: String) -> float:
	var tagged := str(properties.get("width", "")).to_float()
	if tagged > 0.0 and tagged < 60.0:
		return tagged
	var lanes := str(properties.get("lanes", "")).to_int()
	if lanes > 0 and lanes <= 12 and road_class not in ["footway", "cycleway", "path", "steps", "pedestrian"]:
		return float(lanes) * 3.2 + 1.0
	match road_class:
		"motorway", "motorway_link":
			return 22.0
		"trunk", "trunk_link":
			return 19.0
		"primary", "primary_link":
			return 16.0
		"secondary", "secondary_link":
			return 13.0
		"tertiary", "tertiary_link":
			return 10.0
		"residential", "unclassified", "living_street":
			return 7.0
		"service":
			return 5.5
		"pedestrian":
			return 4.0
		"busway", "bus_guideway":
			return 3.5
		"cycleway", "footway", "path":
			return 2.5
		"track":
			return 3.5
		"steps":
			return 2.0
	return 6.0


func _add_markings(white_tool: SurfaceTool, yellow_tool: SurfaceTool, raw_points: Array, width: float, road_class: String, properties: Dictionary) -> void:
	var points := _points_3d(raw_points, 0.09)
	if points.size() < 2:
		return
	var oneway := str(properties.get("oneway", "no")) in ["yes", "true", "1", "-1"]
	var divided := road_class in ["motorway", "trunk"]
	if not oneway and not divided and width >= 6.0:
		var offset := 0.08 if width >= 9.0 else 0.0
		_add_offset_line(yellow_tool, points, offset, 0.11, 0.0)
		if offset > 0.0:
			_add_offset_line(yellow_tool, points, -offset, 0.11, 0.0)
	if width >= 12.0 and road_class in ["motorway", "trunk", "primary"]:
		_add_offset_line(white_tool, points, width * 0.5 - 0.35, 0.12, 0.0)
		_add_offset_line(white_tool, points, -width * 0.5 + 0.35, 0.12, 0.0)
	var lane_count := str(properties.get("lanes", "")).to_int()
	if lane_count < 2:
		lane_count = 4 if divided else (2 if width >= 6.0 else 1)
	if lane_count > 1 and (oneway or divided or lane_count > 2):
		for lane_index in range(1, lane_count):
			var offset := -width * 0.5 + width * float(lane_index) / float(lane_count)
			if not oneway and absf(offset) < width / float(lane_count) * 0.15:
				continue
			_add_offset_line(white_tool, points, offset, 0.1, 3.0, 6.0)


func _add_offset_line(tool: SurfaceTool, points: Array[Vector3], offset: float, mark_width: float, dash_on: float, dash_off: float = 0.0) -> void:
	var distance := 0.0
	for index in range(points.size() - 1):
		var a: Vector3 = points[index]
		var b: Vector3 = points[index + 1]
		var segment_length := Vector2(a.x - b.x, a.z - b.z).length()
		if segment_length < 0.01:
			continue
		var direction := Vector3(b.x - a.x, 0.0, b.z - a.z).normalized()
		var normal := Vector3(-direction.z, 0.0, direction.x)
		if dash_on <= 0.0:
			_add_strip(tool, a + normal * offset, b + normal * offset, mark_width)
			distance += segment_length
			continue
		var cursor := 0.0
		var period := dash_on + dash_off
		while cursor < segment_length:
			var phase := fposmod(distance + cursor, period)
			if phase < dash_on:
				var length := minf(segment_length - cursor, dash_on - phase)
				var start := a.lerp(b, cursor / segment_length) + normal * offset
				var end := a.lerp(b, (cursor + length) / segment_length) + normal * offset
				_add_strip(tool, start, end, mark_width)
				cursor += length
			else:
				cursor += minf(segment_length - cursor, period - phase)
		distance += segment_length


func _build_buildings(features: Array) -> void:
	var wall_tool := SurfaceTool.new()
	var roof_tool := SurfaceTool.new()
	var window_tool := SurfaceTool.new()
	var frame_tool := SurfaceTool.new()
	wall_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	roof_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	window_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	frame_tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0

	for feature in features:
		var points := _valid_polygon(feature.get("geometry", []))
		if points.size() < 3:
			continue
		var tags: Dictionary = feature.get("tags", {})
		var height := _building_height(tags, points)
		var color := _building_color(tags, str(feature.get("id", "")))
		var center := Vector2.ZERO
		for point in points:
			center += point
		center /= float(points.size())
		var include_windows := center.length() <= DETAILED_BUILDING_RADIUS
		_add_building_walls(wall_tool, window_tool, frame_tool, points, height, tags, color, include_windows)
		_add_polygon(roof_tool, points, height, color.lightened(0.06))
		count += 1

	var walls := _add_mesh(_commit_mesh(wall_tool, _wall_material), "OSM building facades")
	_add_mesh(_commit_mesh(roof_tool, _roof_material), "OSM building roofs")
	var windows := _add_mesh(_commit_mesh(window_tool, _window_material), "Procedural facade windows")
	var frames := _add_mesh(_commit_mesh(frame_tool, _window_frame_material), "Procedural window frames")
	if windows:
		windows.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if frames:
		frames.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if walls:
		walls.create_trimesh_collision()


func _building_height(tags: Dictionary, points: Array[Vector2]) -> float:
	var tagged := str(tags.get("height", "")).trim_suffix(" m").to_float()
	if tagged > 2.5 and tagged < 180.0:
		return tagged
	var levels := str(tags.get("building:levels", tags.get("levels", ""))).to_int()
	if levels > 0 and levels <= 60:
		return float(levels) * 3.2
	var kind := str(tags.get("building", ""))
	var area := 0.0
	for index in range(points.size()):
		var point := points[index]
		var next_point := points[(index + 1) % points.size()]
		area += point.x * next_point.y - next_point.x * point.y
	area = absf(area) * 0.5
	var estimated_floors := 2
	if kind in ["commercial", "office", "retail", "hotel", "apartments"]:
		estimated_floors = 5
	elif kind in ["industrial", "warehouse", "school", "hospital", "public"]:
		estimated_floors = 3
	if area > 5000.0:
		estimated_floors = maxi(estimated_floors, 8)
	elif area > 1500.0:
		estimated_floors = maxi(estimated_floors, 5)
	elif area > 500.0:
		estimated_floors = maxi(estimated_floors, 3)
	return float(estimated_floors) * 3.2


func _building_color(tags: Dictionary, identity: String) -> Color:
	var palettes := [
		Color("#c5b9a2"),
		Color("#b5b4aa"),
		Color("#d0c8b8"),
		Color("#9ca5a3"),
		Color("#c2b9ae"),
		Color("#aeb6b4"),
	]
	var material := str(tags.get("building:material", "")).to_lower()
	if "glass" in material:
		return Color("#758c91")
	var tagged_color := str(tags.get("building:colour", tags.get("building:color", "")))
	if not tagged_color.is_empty():
		return Color.from_string(tagged_color, palettes[absi(hash(identity)) % palettes.size()])
	return palettes[absi(hash(identity)) % palettes.size()]


func _add_building_walls(wall_tool: SurfaceTool, window_tool: SurfaceTool, frame_tool: SurfaceTool, points: Array[Vector2], height: float, tags: Dictionary, color: Color, include_windows: bool) -> void:
	var tagged_floor_count := str(tags.get("building:levels", tags.get("levels", ""))).to_int()
	var floor_count := clampi(tagged_floor_count if tagged_floor_count > 0 else ceili(height / 3.2), 1, 30)
	var floor_height := height / float(floor_count)
	var signed_area := 0.0
	for index in range(points.size()):
		var point := points[index]
		var next_point := points[(index + 1) % points.size()]
		signed_area += point.x * next_point.y - next_point.x * point.y
	var outward_sign := -1.0 if signed_area > 0.0 else 1.0

	for index in range(points.size()):
		var a := points[index]
		var b := points[(index + 1) % points.size()]
		var edge_length := a.distance_to(b)
		if edge_length < 0.2:
			continue
		var bottom_a := Vector3(a.x, 0.0, a.y)
		var bottom_b := Vector3(b.x, 0.0, b.y)
		var top_a := Vector3(a.x, height, a.y)
		var top_b := Vector3(b.x, height, b.y)
		if signed_area > 0.0:
			_emit_quad(wall_tool, bottom_b, bottom_a, top_b, top_a, color)
		else:
			_emit_quad(wall_tool, bottom_a, bottom_b, top_a, top_b, color)
		if not include_windows or edge_length < 2.8:
			continue
		var window_spacing := 3.3
		var windows_per_floor := mini(20, int(edge_length / window_spacing))
		for floor_index in range(floor_count):
			var center_y := float(floor_index) * floor_height + floor_height * 0.58
			if center_y + 0.65 >= height:
				continue
			for window_index in range(windows_per_floor):
				var t := (float(window_index) + 0.5) / float(windows_per_floor)
				var center := Vector3(lerpf(a.x, b.x, t), center_y, lerpf(a.y, b.y, t))
				var direction := Vector3(b.x - a.x, 0.0, b.y - a.y).normalized()
				var outward := Vector3(-direction.z, 0.0, direction.x) * outward_sign * 0.025
				var half_width := minf(0.65, edge_length / float(windows_per_floor) * 0.22)
				var lower_left := center - direction * half_width + outward + Vector3(0.0, -0.45, 0.0)
				var lower_right := center + direction * half_width + outward + Vector3(0.0, -0.45, 0.0)
				var upper_left := center - direction * half_width + outward + Vector3(0.0, 0.45, 0.0)
				var upper_right := center + direction * half_width + outward + Vector3(0.0, 0.45, 0.0)
				if signed_area > 0.0:
					_emit_quad(window_tool, lower_right, lower_left, upper_right, upper_left, Color.WHITE)
				else:
					_emit_quad(window_tool, lower_left, lower_right, upper_left, upper_right, Color.WHITE)
				var frame := 0.045
				var lower_left_inner := lower_left + direction * frame
				var lower_right_inner := lower_right - direction * frame
				var upper_left_inner := upper_left + direction * frame
				var upper_right_inner := upper_right - direction * frame
				_emit_quad(frame_tool, lower_left, lower_right, lower_left + Vector3(0.0, frame, 0.0), lower_right + Vector3(0.0, frame, 0.0), Color.WHITE)
				_emit_quad(frame_tool, upper_left - Vector3(0.0, frame, 0.0), upper_right - Vector3(0.0, frame, 0.0), upper_left, upper_right, Color.WHITE)
				_emit_quad(frame_tool, lower_left, lower_left_inner, upper_left, upper_left_inner, Color.WHITE)
				_emit_quad(frame_tool, lower_right_inner, lower_right, upper_right_inner, upper_right, Color.WHITE)
				var center_lower_left := center - direction * frame + outward + Vector3(0.0, -0.45, 0.0)
				var center_lower_right := center + direction * frame + outward + Vector3(0.0, -0.45, 0.0)
				var center_upper_left := center - direction * frame + outward + Vector3(0.0, 0.45, 0.0)
				var center_upper_right := center + direction * frame + outward + Vector3(0.0, 0.45, 0.0)
				_emit_quad(frame_tool, center_lower_left, center_lower_right, center_upper_left, center_upper_right, Color.WHITE)


func _build_shops(shops: Array) -> void:
	for shop in shops:
		var position: Array = shop.get("position", [])
		if position.size() < 2:
			continue
		var x := float(position[0])
		var z := float(position[1])
		var category := str(shop.get("category", "minimarket"))
		var brand := str(shop.get("brand", category)).to_lower()
		var sign_color := Color("#2c9b57")
		if "alfamart" in brand or category == "alfamart":
			sign_color = Color("#b52d36")
		elif "indomaret" in brand or category == "indomaret":
			sign_color = Color("#225d9a")
		elif category == "alfamidi":
			sign_color = Color("#dbad33")

		var sign := MeshInstance3D.new()
		var sign_mesh := BoxMesh.new()
		sign_mesh.size = Vector3(4.0, 1.0, 0.16)
		sign.mesh = sign_mesh
		sign.position = Vector3(x, 4.3, z)
		var sign_material := StandardMaterial3D.new()
		sign_material.albedo_color = sign_color
		sign_material.roughness = 0.7
		sign.material_override = sign_material
		add_child(sign)

		var label := Label3D.new()
		label.text = str(shop.get("name", category))
		label.font_size = 30
		label.pixel_size = 0.009
		label.outline_size = 6
		label.modulate = Color.WHITE
		label.outline_modulate = Color("#25292b")
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.position = Vector3(x, 4.32, z - 0.1)
		add_child(label)


func _build_trees(osm_trees: Array) -> void:
	var positions: Array[Vector2] = []
	for tree in osm_trees:
		var point: Array = tree.get("position", [])
		if point.size() >= 2:
			positions.append(Vector2(float(point[0]), float(point[1])))

	if positions.is_empty():
		return
	_tree_count = mini(positions.size(), 250)
	positions.resize(_tree_count)

	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.13
	trunk_mesh.bottom_radius = 0.22
	trunk_mesh.height = 3.0
	trunk_mesh.radial_segments = 6
	var leaf_mesh := SphereMesh.new()
	leaf_mesh.radius = 1.15
	leaf_mesh.height = 2.5
	leaf_mesh.radial_segments = 7
	leaf_mesh.rings = 4

	var trunk_material := StandardMaterial3D.new()
	trunk_material.albedo_color = Color("#65482f")
	var leaf_material := StandardMaterial3D.new()
	leaf_material.albedo_color = Color("#4c7045")
	leaf_material.roughness = 0.94

	var trunk_instances := MultiMesh.new()
	trunk_instances.transform_format = MultiMesh.TRANSFORM_3D
	trunk_instances.mesh = trunk_mesh
	trunk_instances.instance_count = positions.size()
	var leaf_instances := MultiMesh.new()
	leaf_instances.transform_format = MultiMesh.TRANSFORM_3D
	leaf_instances.mesh = leaf_mesh
	leaf_instances.instance_count = positions.size()
	for index in range(positions.size()):
		var point := positions[index]
		trunk_instances.set_instance_transform(index, Transform3D(Basis.IDENTITY, Vector3(point.x, 1.5, point.y)))
		leaf_instances.set_instance_transform(index, Transform3D(Basis.IDENTITY.scaled(Vector3(1.0, 1.15, 1.0)), Vector3(point.x, 3.8, point.y)))

	var trunks := MultiMeshInstance3D.new()
	trunks.name = "OSM tree trunks"
	trunks.multimesh = trunk_instances
	trunks.material_override = trunk_material
	add_child(trunks)
	var leaves := MultiMeshInstance3D.new()
	leaves.name = "OSM tree canopies"
	leaves.multimesh = leaf_instances
	leaves.material_override = leaf_material
	add_child(leaves)


func _create_player() -> void:
	_player = CharacterBody3D.new()
	_player.name = "Player"
	_player.position = Vector3(PLAYER_SPAWN.x, 1.2, PLAYER_SPAWN.y)
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.42
	capsule.height = 1.8
	var collision := CollisionShape3D.new()
	collision.shape = capsule
	collision.position.y = 0.9
	_player.add_child(collision)

	var avatar_scene := load("res://models/hero-baru.glb") as PackedScene
	if avatar_scene == null:
		push_error("Could not load the mapped-scene avatar model at res://models/hero-baru.glb.")
	else:
		_avatar = avatar_scene.instantiate() as Node3D
		if _avatar == null:
			push_error("The imported avatar scene has no Node3D root.")
		else:
			_avatar.name = "AnimatedHumanAvatar"
			_avatar.rotation.y = PI
			var avatar_meshes := _avatar.find_children("*", "MeshInstance3D", true, false)
			if not avatar_meshes.is_empty():
				var avatar_mesh := avatar_meshes[0] as MeshInstance3D
				var model_height := avatar_mesh.get_aabb().size.y
				if model_height > 0.001:
					_avatar.scale = Vector3.ONE * (1.8 / model_height)
			_player.add_child(_avatar)
			_avatar_animation_player = _avatar.find_child("AnimationPlayer", true, false) as AnimationPlayer
			if _avatar_animation_player == null:
				push_error("The imported avatar does not contain an AnimationPlayer.")
			else:
				_play_avatar_animation("idle")

	var pivot := Node3D.new()
	pivot.name = "CameraPivot"
	pivot.position.y = 1.5
	_player.add_child(pivot)
	_camera = Camera3D.new()
	_camera.position = Vector3(0.0, 5.5, CAMERA_DISTANCE)
	_camera.fov = 58.0
	pivot.add_child(_camera)
	add_child(_player)
	_update_camera()


func _physics_process(delta: float) -> void:
	if _player == null:
		return
	var input := Vector2(
		Input.get_action_strength("move_right") - Input.get_action_strength("move_left"),
		Input.get_action_strength("move_back") - Input.get_action_strength("move_forward")
	)
	input = input.limit_length()
	var direction := Vector3(input.x, 0.0, -input.y).rotated(Vector3.UP, _camera_yaw)
	var speed := PLAYER_RUN_SPEED if Input.is_action_pressed("run") else PLAYER_WALK_SPEED
	_player.velocity.x = direction.x * speed
	_player.velocity.z = direction.z * speed
	if direction.length_squared() > 0.001 and _avatar != null:
		_avatar.rotation.y = atan2(direction.x, -direction.z) + PI
	_update_avatar_animation(direction.length_squared() > 0.001, Input.is_action_pressed("run"))
	if not _player.is_on_floor():
		_player.velocity.y -= GRAVITY * delta
	elif _player.velocity.y < 0.0:
		_player.velocity.y = 0.0
	_player.move_and_slide()
	_update_camera()


func _update_avatar_animation(moving: bool, running: bool) -> void:
	if _avatar_animation_player == null:
		return
	var wanted := "run" if moving else "idle"
	_play_avatar_animation(wanted)
	_avatar_animation_player.speed_scale = 1.0 if not moving or running else 0.55


func _play_avatar_animation(fragment: String) -> void:
	if _avatar_animation_player == null:
		return
	for animation_name in _avatar_animation_player.get_animation_list():
		if str(animation_name).to_lower().contains(fragment):
			if _current_avatar_animation != animation_name:
				_avatar_animation_player.play(animation_name, 0.2)
				_current_avatar_animation = animation_name
			return
	push_error("The avatar is missing the requested '%s' animation." % fragment)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		_dragging_camera = event.pressed
	elif event is InputEventMouseMotion and _dragging_camera:
		_rotate_camera(event.relative)
	elif event is InputEventScreenDrag and event.position.x > get_viewport().get_visible_rect().size.x * 0.4:
		_rotate_camera(event.relative)


func _rotate_camera(relative: Vector2) -> void:
	_camera_yaw -= relative.x * 0.004
	_camera_pitch = clampf(_camera_pitch + relative.y * 0.003, 0.08, 0.82)
	_update_camera()


func _update_camera() -> void:
	if _camera == null:
		return
	var horizontal := CAMERA_DISTANCE * cos(_camera_pitch)
	var vertical := CAMERA_DISTANCE * sin(_camera_pitch) + 1.0
	_camera.position = Vector3(
		sin(_camera_yaw) * horizontal,
		vertical,
		cos(_camera_yaw) * horizontal
	)
	_camera.look_at(_player.global_position + Vector3(0.0, 1.3, 0.0))


func _points_3d(raw_points: Array, height: float) -> Array[Vector3]:
	var result: Array[Vector3] = []
	for raw_point in raw_points:
		if raw_point is Array and raw_point.size() >= 2:
			result.append(Vector3(float(raw_point[0]), height, float(raw_point[1])))
	return result


func _valid_polygon(raw_geometry: Array) -> Array[Vector2]:
	if raw_geometry.is_empty():
		return []
	var ring := raw_geometry
	var first_point: Variant = raw_geometry[0]
	if first_point is Array and not first_point.is_empty() and first_point[0] is Array:
		ring = first_point
	var points: Array[Vector2] = []
	for raw_point in ring:
		if raw_point is Array and raw_point.size() >= 2:
			points.append(Vector2(float(raw_point[0]), float(raw_point[1])))
	if points.size() > 2 and points[0].is_equal_approx(points[-1]):
		points.pop_back()
	return points


func _add_polygon(tool: SurfaceTool, points: Array[Vector2], height: float, color: Color) -> void:
	var polygon := PackedVector2Array(points)
	var indices := Geometry2D.triangulate_polygon(polygon)
	if indices.is_empty():
		return
	for index in range(0, indices.size(), 3):
		var a: Vector2 = polygon[indices[index]]
		var b: Vector2 = polygon[indices[index + 1]]
		var c: Vector2 = polygon[indices[index + 2]]
		_emit_triangle(tool, Vector3(a.x, height, a.y), Vector3(b.x, height, b.y), Vector3(c.x, height, c.y), color)


func _add_polyline(tool: SurfaceTool, raw_points: Array, width: float, height: float) -> void:
	var points := _points_3d(raw_points, height)
	for index in range(points.size() - 1):
		_add_strip(tool, points[index], points[index + 1], width)


func _add_strip(tool: SurfaceTool, a: Vector3, b: Vector3, width: float) -> void:
	var direction := Vector3(b.x - a.x, 0.0, b.z - a.z)
	if direction.length_squared() < 0.0001:
		return
	direction = direction.normalized()
	var side := Vector3(-direction.z, 0.0, direction.x) * width * 0.5
	_emit_quad(tool, a - side, b - side, a + side, b + side, Color.WHITE)


func _add_box(tool: SurfaceTool, center: Vector3, size: Vector3, color: Color) -> void:
	var half := size * 0.5
	var p000 := center + Vector3(-half.x, -half.y, -half.z)
	var p001 := center + Vector3(-half.x, -half.y, half.z)
	var p010 := center + Vector3(-half.x, half.y, -half.z)
	var p011 := center + Vector3(-half.x, half.y, half.z)
	var p100 := center + Vector3(half.x, -half.y, -half.z)
	var p101 := center + Vector3(half.x, -half.y, half.z)
	var p110 := center + Vector3(half.x, half.y, -half.z)
	var p111 := center + Vector3(half.x, half.y, half.z)
	_emit_quad(tool, p000, p100, p001, p101, color)
	_emit_quad(tool, p010, p110, p011, p111, color)
	_emit_quad(tool, p000, p010, p100, p110, color)
	_emit_quad(tool, p001, p011, p101, p111, color)
	_emit_quad(tool, p000, p010, p001, p011, color)
	_emit_quad(tool, p100, p110, p101, p111, color)


func _emit_quad(tool: SurfaceTool, lower_left: Vector3, lower_right: Vector3, upper_left: Vector3, upper_right: Vector3, color: Color) -> void:
	_emit_triangle(tool, lower_left, lower_right, upper_left, color)
	_emit_triangle(tool, lower_right, upper_right, upper_left, color)


func _emit_triangle(tool: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, color: Color) -> void:
	var normal := (b - a).cross(c - a).normalized()
	if normal.y < 0.0:
		normal = -normal
		var temp := b
		b = c
		c = temp
	tool.set_color(color)
	tool.set_normal(normal)
	tool.add_vertex(a)
	tool.set_color(color)
	tool.set_normal(normal)
	tool.add_vertex(b)
	tool.set_color(color)
	tool.set_normal(normal)
	tool.add_vertex(c)


func _add_mesh(mesh: Mesh, object_name: String) -> MeshInstance3D:
	if mesh == null or mesh.get_surface_count() == 0:
		return null
	var instance := MeshInstance3D.new()
	instance.name = object_name
	instance.mesh = mesh
	add_child(instance)
	return instance


func _commit_mesh(tool: SurfaceTool, material: Material) -> ArrayMesh:
	tool.set_material(material)
	return tool.commit()


func _update_status() -> void:
	var metadata: Dictionary = _scene_data.get("meta", {})
	var counts: Dictionary = metadata.get("counts", {})
	_status_label.text = "%s bangunan · %s jalan · %s toko" % [
		str(int(counts.get("buildings", 0))),
		str(int(counts.get("roads", 0))),
		str(int(counts.get("shops", 0))),
	]
