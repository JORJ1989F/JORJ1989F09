import {
	BoxGeometry,
	BufferAttribute,
	Vector3
} from 'three';

const _tempNormal = new Vector3();

// Which way each corner of the box points, and where it sits along the rounded edge, only depends on the number of segments.
// It is worked out once per segment count and shared by every box after that.
const _shared = new Map();

function shared( segments, base ) {

	let t = _shared.get( segments );
	if ( t ) return t;

	const flat = base.toNonIndexed(), p = flat.attributes.position.array, n = p.length / 3, halfSegmentSize = 0.5 / segments, halfArc = Math.PI / 4;
	t = { n, dir: new Float64Array( n * 3 ), sign: new Int8Array( n * 3 ), arc: new Float64Array( n * 2 ), near: new Uint8Array( n * 2 ), groups: base.groups.map( g => ( { ...g } ) ), parameters: base.parameters };
	const normal = new Vector3(), face = new Vector3();
	// per side: direction, then for u and v: axis along the edge, axis left out
	const SIDES = [ [ 1, 0, 0, 'z', 'y', 'y', 'z' ], [ - 1, 0, 0, 'z', 'y', 'y', 'z' ], [ 0, 1, 0, 'x', 'z', 'z', 'x' ], [ 0, - 1, 0, 'x', 'z', 'z', 'x' ], [ 0, 0, 1, 'x', 'y', 'y', 'x' ], [ 0, 0, - 1, 'x', 'y', 'y', 'x' ] ];

	for ( let i = 0; i < n; i ++ ) {

		for ( let a = 0; a < 3; a ++ ) t.sign[ i * 3 + a ] = Math.sign( p[ i * 3 + a ] );
		normal.set( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] );
		normal.x -= Math.sign( normal.x ) * halfSegmentSize;
		normal.y -= Math.sign( normal.y ) * halfSegmentSize;
		normal.z -= Math.sign( normal.z ) * halfSegmentSize;
		normal.normalize();
		t.dir[ i * 3 ] = normal.x; t.dir[ i * 3 + 1 ] = normal.y; t.dir[ i * 3 + 2 ] = normal.z;

		const S = SIDES[ Math.floor( i * 6 / n ) ]; face.set( S[ 0 ], S[ 1 ], S[ 2 ] );
		for ( let k = 0; k < 2; k ++ ) {

			_tempNormal.copy( normal ); _tempNormal[ S[ 4 + k * 2 ] ] = 0; _tempNormal.normalize();
			t.arc[ i * 2 + k ] = 1.0 - ( _tempNormal.angleTo( face ) / halfArc );
			t.near[ i * 2 + k ] = Math.sign( _tempNormal[ S[ 3 + k * 2 ] ] ) === 1 ? 1 : 0;

		}

	}

	_shared.set( segments, t );
	return t;

}

class RoundedBoxGeometry extends BoxGeometry {

	constructor( width = 1, height = 1, depth = 1, segments = 2, radius = 0.1 ) {

		// ensure segments is odd so we have a plane connecting the rounded corners
		segments = segments * 2 + 1;

		// ensure radius isn't bigger than shortest side
		radius = Math.min( width / 2, height / 2, depth / 2, radius );

		super( 1, 1, 1 );

		// if we just have one segment we're the same as a regular box
		if ( segments === 1 ) return;

		const t = shared( segments, _shared.has( segments ) ? null : new BoxGeometry( 1, 1, 1, segments, segments, segments ) ), n = t.n;
		this.index = null;
		this.groups = t.groups.map( g => ( { ...g } ) );
		this.parameters = { ...t.parameters };

		const positions = new Float32Array( n * 3 ), normals = new Float32Array( n * 3 ), uvs = new Float32Array( n * 2 );
		const half = [ width / 2 - radius, height / 2 - radius, depth / 2 - radius ], arcLen = 2 * Math.PI * radius / 4;
		const size = [ width, height, depth ], mid = size.map( s => Math.max( s - 2 * radius, 0 ) ), R = mid.map( m => 0.5 * arcLen / ( arcLen + m ) ), L = mid.map( m => m / ( arcLen + m ) );
		// per side: which measurement u and v run along, and whether they are flipped
		const UV = [ [ 2, 1, 0, 1 ], [ 2, 1, 1, 1 ], [ 0, 2, 1, 0 ], [ 0, 2, 1, 1 ], [ 0, 1, 1, 1 ], [ 0, 1, 0, 1 ] ];

		for ( let i = 0; i < n; i ++ ) {

			const o = i * 3;
			for ( let a = 0; a < 3; a ++ ) {

				const d = t.dir[ o + a ];
				positions[ o + a ] = half[ a ] * t.sign[ o + a ] + d * radius;
				normals[ o + a ] = d;

			}

			const U = UV[ Math.floor( i * 6 / n ) ];
			for ( let k = 0; k < 2; k ++ ) {

				const m = U[ k ], a = t.arc[ i * 2 + k ], v = t.near[ i * 2 + k ] ? a * R[ m ] : L[ m ] + R[ m ] + R[ m ] * ( 1.0 - a );
				uvs[ i * 2 + k ] = U[ 2 + k ] ? 1.0 - v : v;

			}

		}

		this.setAttribute( 'position', new BufferAttribute( positions, 3 ) );
		this.setAttribute( 'normal', new BufferAttribute( normals, 3 ) );
		this.setAttribute( 'uv', new BufferAttribute( uvs, 2 ) );

	}

}

export { RoundedBoxGeometry };
